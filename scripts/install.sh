#!/bin/bash
set -e
echo "Updating system packages ..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get update && sudo apt-get upgrade -y
sudo apt install -y postgresql-client
sudo apt install -y nodejs npm
echo "Installing Docker ..."
echo "-------------------------------------------------------------------------------------------------------"

curl -s https://data-for-all.s3.us-east-1.amazonaws.com/install-docker-for-ubuntu.sh | bash

sudo docker pull postgres

PGHOST="$DB_HOSTNAME"
PGPORT="$DB_PORT"
PGUSER="$DB_USERNAME"
PGPASSWORD="$DB_PASSWORD"
NEW_DB_USER="$NEW_DB_USER"
NEW_DB_PASSWORD="$NEW_DB_PASSWORD"
NEW_DB="$TARGET_DB"
echo "============================================="
echo "$PGHOST $PGPORT $PGUSER $NEW_DB_USER $NEW_DB"
echo "Stopping and removing any existing postgres_instance container, recreating ..."
echo "-------------------------------------------------------------------------------------------------------"
sudo docker rm -f postgres_instance 2>/dev/null || true

sudo docker run -d \
  --name postgres_instance \
  -e POSTGRES_USER="$PGUSER" \
  -e POSTGRES_PASSWORD="$PGPASSWORD" \
  -p "$PGPORT":"$PGPORT" \
  postgres

sleep 5
echo "Creating user $NEW_DB_USER if not exists"
echo "-------------------------------------------------------------------------------------------------------"

PGPASSWORD="$PGPASSWORD" psql -h $PGHOST -p $PGPORT -U $PGUSER -c "
	DO \$\$
	BEGIN
	  IF NOT EXISTS (
		SELECT FROM pg_catalog.pg_roles WHERE rolname = '$NEW_DB_USER'
	  ) THEN
		CREATE ROLE $NEW_DB_USER LOGIN PASSWORD '$NEW_DB_PASSWORD';
		RAISE NOTICE 'User $NEW_DB_USER created';
	  ELSE
		RAISE NOTICE 'User $NEW_DB_USER already exists';
	  END IF;
	END
	\$\$;"

DB_EXISTS=$(PGPASSWORD="$PGPASSWORD" psql -h $PGHOST -p $PGPORT -U $PGUSER -t -c "SELECT COUNT(*) FROM pg_database WHERE datname = '$NEW_DB'" | xargs)

echo "checking if database $NEW_DB exists"
echo "-------------------------------------------------------------------------------------------------------"

if [ "$DB_EXISTS" = "0" ]; then
  PGPASSWORD="$PGPASSWORD" psql -h $PGHOST -p $PGPORT -U $PGUSER -c "CREATE DATABASE $NEW_DB OWNER $NEW_DB_USER;"
  echo "Database $NEW_DB created"
else
  echo "Database $NEW_DB already exists"
fi

echo "granting privs to $NEW_DB_USER on $NEW_DB"
echo "-------------------------------------------------------------------------------------------------------"

PGPASSWORD="$PGPASSWORD" psql -h $PGHOST -p $PGPORT -U $PGUSER -c "GRANT ALL PRIVILEGES ON DATABASE $NEW_DB TO $NEW_DB_USER;"

echo "group and user creation"
echo "-------------------------------------------------------------------------------------------------------"

if ! getent group csye6225 > /dev/null; then
  sudo groupadd csye6225
fi

# If the user exists, remove it first (optional if you want to reset)
if id "appusr" &>/dev/null; then
  sudo deluser --remove-home appusr || true
fi

# Now recreate the user and directory cleanly
sudo adduser --system --ingroup csye6225 --home /opt/csye6225 --shell /usr/sbin/nologin appusr

echo "delegating access to /opt/csye6225 to appusr"
echo "-------------------------------------------------------------------------------------------------------"
sudo mkdir -p /opt/csye6225/webapp
sudo chown appusr:csye6225 /opt/csye6225
sudo chmod 750 /opt/csye6225
sudo rm -rf /opt/csye6225/webapp/*
sudo tar -xzvf webapp.tar.gz -C /opt/csye6225/webapp
sudo mv .env /opt/csye6225/webapp/

echo "access + ownership on /opt/csye6225 to appusr"
sudo chown -R appusr:csye6225 /opt/csye6225/webapp
sudo chmod -R 750 /opt/csye6225/webapp
sudo chmod 500 /opt/csye6225/webapp/.env

sudo -u appusr bash -c "cd /opt/csye6225/webapp && npm run build"

# Kill any running node processes
if pgrep node > /dev/null; then
  sudo pkill -9 node || true
  echo "Existing Node.js processes killed."
else
  echo "No running Node.js processes found."
fi

echo "steps completed successfully"