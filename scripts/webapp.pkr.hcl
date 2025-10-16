packer {
  required_plugins {
    amazon = {
      version = ">= 1.2.8"
      source  = "github.com/hashicorp/amazon"
    }
  }
}

variable "DB_HOSTNAME" { default = "dummy-host" }
variable "DB_PORT" { default = "5432" }
variable "DB_USERNAME" { default = "dummy-user" }
variable "DB_PASSWORD" { default = "dummy-pass" }
variable "ENTRYPOINT_DB" { default = "entrypoint-db" }
variable "TARGET_DB" { default = "dummy-target" }
variable "TARGET_SCHEMA" { default = "dummy-schema" }
variable "DATABASE_URL" { default = "dummy-url" }
variable "NEW_DB_USER" { default = "dummy-newuser" }
variable "NEW_DB_PASSWORD" { default = "dummy-newpass" }
variable "NEW_DB" { default = "dummy-db" }

source "amazon-ebs" "ubuntu" {
  ami_name      = "webapp-{{timestamp}}"
  instance_type = "t2.micro"
  region        = "us-east-1"
  source_ami    = "ami-0360c520857e3138f"
  ssh_username  = "ubuntu"
  ami_users     = ["803355016815"]
  tags = {
    Name = "webapp-ami"
    org  = "NSCC"
  }
}

build {
  name = "aws-ami-build"
  sources = [
    "source.amazon-ebs.ubuntu"
  ]

  provisioner "file" {
    source      = "webapp.tar.gz"
    destination = "/home/ubuntu/webapp.tar.gz"
  }

  provisioner "file" {
    source      = "../.env"
    destination = "/home/ubuntu/.env"
  }

  provisioner "file" {
    source      = "app.service"
    destination = "/home/ubuntu/app.service"
  }

  provisioner "shell" {
    script = "install.sh"
    environment_vars = [
      "DB_HOSTNAME=${var.DB_HOSTNAME}",
      "DB_PORT=${var.DB_PORT}",
      "DB_USERNAME=${var.DB_USERNAME}",
      "DB_PASSWORD=${var.DB_PASSWORD}",
      "NEW_DB_USER=${var.NEW_DB_USER}",
      "NEW_DB_PASSWORD=${var.NEW_DB_PASSWORD}",
      "NEW_DB=${var.NEW_DB}"
    ]
  }

  provisioner "shell" {
    inline = [
      "sudo mv /home/ubuntu/app.service /etc/systemd/system/app.service",
      "sudo systemctl daemon-reload",
      "sudo systemctl enable app.service",
      "sudo systemctl start app.service",
      "sudo systemctl status app.service --no-pager"
    ]
  }
}
