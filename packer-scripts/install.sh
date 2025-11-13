#!/bin/bash
set -e
echo "Updating system packages ..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get update && sudo apt-get upgrade -y

echo "Installing Packages..."
echo "-------------------------------------------------------------------------------------------------------"
sudo apt-get install -y nodejs npm unzip
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

echo "Installing Amazon CloudWatch Agent..."
echo "-------------------------------------------------------------------------------------------------------"
curl -O https://amazoncloudwatch-agent.s3.amazonaws.com/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb

echo "group and user creation"
echo "-------------------------------------------------------------------------------------------------------"

if ! getent group csye6225 > /dev/null; then
  sudo groupadd csye6225
fi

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

echo "---------------------------------------------"
echo "Configure CloudWatch Agent"
sudo mkdir -p /opt/aws/amazon-cloudwatch-agent/etc
sudo tee /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json > /dev/null <<'EOF'
{
  "agent": {
    "metrics_collection_interval": 60,
    "run_as_user": "root"
  },
  "metrics": {
    "namespace": "webapp/custom",
    "metrics_collected": {
      "statsd": {
        "service_address": ":8125",
        "metrics_aggregation_interval": 60
      },
      "mem": { "measurement": ["mem_used_percent"] },
      "cpu": { "measurement": ["cpu_usage_user", "cpu_usage_system", "cpu_usage_idle"] }
    }
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/webapp.log",
            "log_group_name": "webapp-logs",
            "log_stream_name": "{instance_id}"
          },
          {
            "file_path": "/var/log/syslog",
            "log_group_name": "system-logs",
            "log_stream_name": "{instance_id}"
          }
        ]
      }
    }
  }
}
EOF

sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json -s

# Enable CloudWatch Agent to start on boot
sudo systemctl enable amazon-cloudwatch-agent.service

# Deploy your Node.js systemd service
sudo mv /home/ubuntu/app.service /etc/systemd/system/app.service
sudo systemctl daemon-reload
sudo systemctl enable app.service

# Start services
sudo systemctl start amazon-cloudwatch-agent.service
sudo systemctl start app.service

echo "steps completed successfully"