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
}

build {
  name = "aws-ami-build"
  sources = [
    "source.amazon-ebs.ubuntu"
  ]

  # provisioner "file" {
  #   source      = "../../.env"
  #   destination = "/home/ubuntu/.env"
  # }

  # provisioner "file" {
  #   source      = "../../webapp.tar.gz"
  #   destination = "/home/ubuntu/webapp.tar.gz"
  # }

}
