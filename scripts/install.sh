#!/bin/bash
set -e
echo "Updating system packages ..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get update && sudo apt-get upgrade -y

echo "Installing Application Packages..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get install -y postgresql postgresql-contrib postgresql-client nodejs npm

# Start Postgres
sudo systemctl enable postgresql
sudo systemctl start postgresql

# Create the new user with appropriate permissions
echo "Creating database user with appropriate permissions..."
echo "-------------------------------------------------------------------------------------------------------"

sudo -u postgres psql <<EOF
-- Create the user if it doesn't exist
DO \$\$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${NEW_DB_USER}') THEN
      CREATE ROLE ${NEW_DB_USER} WITH LOGIN PASSWORD '${NEW_DB_PASSWORD}';
   END IF;
END
\$\$;

-- Grant connection to postgres database (ENTRYPOINT_DB)
GRANT CONNECT ON DATABASE ${ENTRYPOINT_DB} TO ${NEW_DB_USER};

-- Grant ability to create databases
ALTER ROLE ${NEW_DB_USER} WITH CREATEDB;

-- Connect to the postgres database to set schema permissions
\c ${ENTRYPOINT_DB};

-- Grant usage on schema public in the postgres database
GRANT USAGE ON SCHEMA public TO ${NEW_DB_USER};

-- Grant select permission on catalog tables to allow checking if databases exist
GRANT SELECT ON pg_database TO ${NEW_DB_USER};
GRANT SELECT ON pg_namespace TO ${NEW_DB_USER};
EOF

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