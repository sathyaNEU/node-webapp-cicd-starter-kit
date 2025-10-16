packer {
  required_plugins {
    amazon = {
      version = ">= 1.2.8"
      source  = "github.com/hashicorp/amazon"
    }
  }
}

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
    source      = "../webapp.tar.gz"
    destination = "/home/ubuntu/webapp.tar.gz"
  }

  provisioner "file" {
    source      = "../.env"
    destination = "/home/ubuntu/.env"
  }

  provisioner "file" {
    source      = "../app.service"
    destination = "/home/ubuntu/app.service"
  }

  provisioner "shell" {
    script = "../install.sh"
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
