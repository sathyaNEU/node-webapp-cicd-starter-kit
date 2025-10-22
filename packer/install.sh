#!/bin/bash
set -e
echo "Updating system packages ..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get update && sudo apt-get upgrade -y

echo "Installing Application Packages..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get install -y nodejs npm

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

echo "access + ownership on /opt/csye6225 to appusr"
sudo chown -R appusr:csye6225 /opt/csye6225/webapp
sudo chmod -R 750 /opt/csye6225/webapp

echo "steps completed successfully"