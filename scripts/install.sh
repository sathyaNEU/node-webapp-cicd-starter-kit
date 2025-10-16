#!/bin/bash
set -e
echo "Updating system packages ..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get update && sudo apt-get upgrade -y

NEW_DB_USER="$NEW_DB_USER"
NEW_DB_PASSWORD="$NEW_DB_PASSWORD"
NEW_DB="$NEW_DB"

echo "Installing PostgreSQL natively..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get install -y postgresql postgresql-contrib postgresql-client nodejs npm

# Start Postgres
sudo systemctl enable postgresql
sudo systemctl start postgresql

# Create users and databases
sudo -u postgres psql <<EOF
DO \$\$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${NEW_DB_USER}') THEN
      CREATE ROLE ${NEW_DB_USER} LOGIN PASSWORD '${NEW_DB_PASSWORD}';
   END IF;
END
\$\$;
EOF

DB_EXISTS=$(sudo -u postgres psql -tAc "SELECT COUNT(*) FROM pg_database WHERE datname = '${NEW_DB}'")

if [ "$DB_EXISTS" = "0" ]; then
  sudo -u postgres createdb -O ${NEW_DB_USER} ${NEW_DB}
  echo "Database ${NEW_DB} created"
else
  echo "Database ${NEW_DB} already exists"
fi

sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ${NEW_DB} TO ${NEW_DB_USER};"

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