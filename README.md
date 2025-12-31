# Node.js User & Product Management API with Infrastructure Automation

A comprehensive Node.js/Express server with user management, product management, health checks, and complete AWS infrastructure automation using Packer, GitHub Actions CI/CD, and auto-scaling deployment strategies.

![Project Architecture](https://img.shields.io/badge/Node.js-Express-green) ![Database](https://img.shields.io/badge/Database-PostgreSQL-blue) ![ORM](https://img.shields.io/badge/ORM-Prisma-lightblue) ![Infrastructure](https://img.shields.io/badge/Infrastructure-Packer-orange) ![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-purple) ![AWS](https://img.shields.io/badge/AWS-EC2%20%7C%20S3%20%7C%20RDS-yellow)

## 🏗️ Project Architecture Overview

This project implements a production-ready web application with a comprehensive infrastructure-as-code approach:

```
┌─────────────────────────────────────────────────────────────────┐
│                     GitHub Actions CI/CD Pipeline               │
├─────────────────────────────────────────────────────────────────┤
│ Pull Request → Tests → Packer Validation → AMI Build → Deploy   │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                        Packer AMI Builder                       │
├─────────────────────────────────────────────────────────────────┤
│ • Ubuntu Base Image (ami-0360c520857e3138f)                    │
│ • Node.js Runtime Environment                                   │
│ • Application Code & Dependencies                              │
│ • CloudWatch Agent Configuration                               │
│ • Systemd Service Setup                                        │
│ • Security Hardening                                           │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                 AWS Infrastructure Deployment                   │
├─────────────────────────────────────────────────────────────────┤
│ • Auto Scaling Group with Rolling Updates                      │
│ • Application Load Balancer                                    │
│ • RDS PostgreSQL Database                                      │
│ • S3 Bucket for File Storage                                   │
│ • CloudWatch Monitoring & Logging                              │
│ • SNS Email Notifications                                      │
└─────────────────────────────────────────────────────────────────┘
```

## 🎯 Key Features

### Application Features
- **Health Check Endpoint**: `/healthz` with database connectivity validation
- **User Management**: Complete registration, authentication, profile updates with email verification
- **Product CRUD Operations**: Full product lifecycle with user ownership
- **File Upload**: Product image management with S3 integration
- **Authentication**: Basic Authentication with bcrypt password hashing
- **Input Validation**: Comprehensive validation and sanitization using Zod
- **Monitoring**: StatsD metrics collection and Winston logging
- **Email Verification**: SNS-based email verification system

### Infrastructure Features
- **Immutable Infrastructure**: Packer-based AMI creation with zero-downtime deployments
- **CI/CD Pipeline**: Automated testing, validation, and deployment
- **Auto Scaling**: Dynamic scaling based on demand with health checks
- **Rolling Updates**: Zero-downtime deployments with instance refresh
- **Monitoring & Alerting**: CloudWatch logs and metrics with StatsD integration
- **Security**: Systemd service isolation, least privilege access

## 📁 Project Structure

```
sathyaneu-node-webapp-cicd-starter-kit/
├── README.md                           # This comprehensive documentation
├── package.json                        # Node.js dependencies and scripts
├── requirements.txt                    # Python test dependencies
│
├── src/                               # Application source code
│   ├── index.js                       # Main Express server
│   ├── bootstrap.js                   # Database initialization
│   └── utils/                         # Utility modules
│       ├── custom-helper.js           # Validation, auth, metrics helpers
│       ├── prisma-helper.js           # Database operations
│       └── s3.js                      # AWS S3 file operations
│
├── prisma/                            # Database schema and migrations
│   ├── schema.prisma                  # Prisma database schema
│   └── migrations/                    # Database migration files
│
├── tests/                             # Test suite
│   └── test_a03.py                    # Comprehensive API tests
│
├── packer-scripts/                    # Infrastructure automation
│   ├── webapp.pkr.hcl                 # Packer configuration
│   ├── install.sh                     # AMI provisioning script
│   └── app.service                    # Systemd service configuration
│
└── .github/workflows/                 # CI/CD pipeline
    ├── ci.yml                         # Continuous integration
    ├── pkr_job_on_merge.yml          # Packer validation on PR
    ├── pkr_job_on_push.yml           # AMI build on merge
    └── rolling_update.yml             # Production deployment
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** v18+
- **PostgreSQL** v13+
- **Python** 3.9+ (for testing)
- **AWS CLI** configured
- **Packer** v1.9.4+

### Local Development Setup

1. **Clone and Install Dependencies**
   ```bash
   git clone <repository-url>
   cd sathyaneu-node-webapp-cicd-starter-kit
   npm install
   pip install -r requirements.txt
   ```

2. **Environment Configuration**
   ```bash
   cat > .env << 'EOF'
   # Database Configuration
   DB_HOSTNAME=localhost
   DB_PORT=5432
   DB_USERNAME=postgres
   DB_PASSWORD=your_password
   ENTRYPOINT_DB=postgres
   TARGET_DB=webapp_db
   TARGET_SCHEMA=webapp_schema
   DATABASE_URL="postgresql://postgres:your_password@localhost:5432/webapp_db?schema=webapp_schema"
   
   # AWS Configuration
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=your_access_key
   AWS_SECRET_ACCESS_KEY=your_secret_key
   S3_BUCKET=your-webapp-bucket
   SNS_TOPIC_ARN=arn:aws:sns:us-east-1:account:email-verification
   
   # Application Configuration
   PORT=3000
   ENVIRONMENT=local
   AUTH_APP_TOKEN=your_secure_token
   EOF
   ```

3. **Database Setup**
   ```bash
   npm run build:dev     # Bootstrap database and run migrations
   ```

4. **Start Development Server**
   ```bash
   npm run start         # Production mode
   # or
   npm run dev          # Development mode with nodemon
   ```

5. **Run Tests**
   ```bash
   npm test             # Full test suite with database reset
   ```

## 🏗️ Packer Infrastructure Automation

### Packer Configuration Overview

The `packer-scripts/webapp.pkr.hcl` file defines our immutable infrastructure approach:

```hcl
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
  source_ami    = "ami-0360c520857e3138f"  # Ubuntu 22.04 LTS
  ssh_username  = "ubuntu"
  ami_users     = ["803355016815"]         # Cross-account AMI sharing
  
  tags = {
    Name = "webapp-ami"
    org  = "NSCC"
    Environment = "{{env `ENVIRONMENT`}}"
    BuildDate = "{{timestamp}}"
  }
}
```

### AMI Provisioning Process

The `install.sh` script performs comprehensive system configuration:

#### 1. System Updates & Package Installation
```bash
# System hardening and updates
sudo apt-get update && sudo apt-get upgrade -y

# Essential packages installation
sudo apt-get install -y nodejs npm unzip

# AWS CLI v2 installation
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install
```

#### 2. CloudWatch Agent Setup
```bash
# CloudWatch Agent installation
curl -O https://amazoncloudwatch-agent.s3.amazonaws.com/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb

# CloudWatch configuration with custom metrics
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
```

#### 3. Security & User Management
```bash
# Create dedicated application group and user
sudo groupadd csye6225
sudo adduser --system --ingroup csye6225 --home /opt/csye6225 --shell /usr/sbin/nologin appusr

# Application directory setup with proper permissions
sudo mkdir -p /opt/csye6225/webapp
sudo chown appusr:csye6225 /opt/csye6225
sudo chmod 750 /opt/csye6225

# Extract application code
sudo tar -xzvf webapp.tar.gz -C /opt/csye6225/webapp
sudo chown -R appusr:csye6225 /opt/csye6225/webapp
sudo chmod -R 750 /opt/csye6225/webapp
```

#### 4. Systemd Service Configuration
```ini
# /etc/systemd/system/app.service
[Unit]
Description=Node.js Web Application Service
After=network.target
ConditionPathExists=/opt/csye6225/webapp/.env

[Service]
User=appusr
Group=csye6225
WorkingDirectory=/opt/csye6225/webapp
EnvironmentFile=/opt/csye6225/webapp/.env
ExecStartPre=/usr/bin/npm run build
ExecStart=/usr/bin/node /opt/csye6225/webapp/src/index.js
Restart=always
RestartSec=10
StandardOutput=append:/var/log/webapp.log
StandardError=append:/var/log/webapp.log
KillMode=process
TimeoutStopSec=10

[Install]
WantedBy=multi-user.target
```

### Packer Build Commands

```bash
# Development workflow
cd packer-scripts

# 1. Compress application for transfer
tar --exclude='packer-scripts/webapp.tar.gz' -czf webapp.tar.gz .

# 2. Initialize Packer plugins
packer init webapp.pkr.hcl

# 3. Validate configuration
packer validate webapp.pkr.hcl

# 4. Format configuration
packer fmt webapp.pkr.hcl

# 5. Build AMI (with AWS profile)
AWS_PROFILE=dev packer build webapp.pkr.hcl

# 6. Debug build (verbose output)
AWS_PROFILE=dev packer build -debug webapp.pkr.hcl
```

## 🔄 CI/CD Pipeline Architecture

### Pipeline Overview

The CI/CD pipeline implements a comprehensive DevOps workflow:

```mermaid
graph LR
    A[Pull Request] --> B[CI Tests]
    B --> C[Packer Validation] 
    C --> D[Code Review]
    D --> E[Merge to Main]
    E --> F[CI Tests]
    F --> G[Packer Build AMI]
    G --> H[Deploy to Environment]
    H --> I[Rolling Update]
```

### 1. Continuous Integration (`ci.yml`)

**Triggers**: Pull requests and workflow calls

```yaml
on:
  pull_request:
    branches: [main]
  workflow_call:

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:latest
        env:
          POSTGRES_USER: ${{ secrets.DB_USERNAME }}
          POSTGRES_PASSWORD: ${{ secrets.DB_PASSWORD }}
          POSTGRES_DB: ${{ vars.ENTRYPOINT_DB }}
        ports: ["5432:5432"]
        options: >-
          --health-cmd="pg_isready"
          --health-interval=10s
          --health-timeout=5s
          --health-retries=5
```

**Workflow Steps**:
1. **Environment Setup**: Node.js, Python, PostgreSQL client
2. **Dependency Installation**: npm and pip packages
3. **Database Bootstrap**: Schema creation and migrations
4. **Application Startup**: Background server launch
5. **Health Check Validation**: Endpoint connectivity test
6. **Comprehensive Testing**: Full test suite execution

### 2. Packer Validation (`pkr_job_on_merge.yml`)

**Triggers**: Pull requests to main/prototyping branches

**Validation Steps**:
```yaml
steps:
  - name: Compress webapp
    run: tar --exclude='packer-scripts/webapp.tar.gz' -czf packer-scripts/webapp.tar.gz .

  - name: Packer Init
    working-directory: packer-scripts
    run: packer init webapp.pkr.hcl

  - name: Packer Format Check
    working-directory: packer-scripts
    run: packer fmt -check webapp.pkr.hcl

  - name: Packer Validate
    working-directory: packer-scripts
    run: packer validate webapp.pkr.hcl
```

### 3. AMI Build Pipeline (`pkr_job_on_push.yml`)

**Triggers**: Push to main/prototyping branches

**Build Process**:
1. **CI Test Execution**: Ensures code quality
2. **AWS Credential Configuration**: Secure authentication
3. **Application Packaging**: Code compression and transfer
4. **Packer AMI Build**: Immutable infrastructure creation
5. **Deployment Trigger**: Automatic environment deployment

### 4. Rolling Update Deployment (`rolling_update.yml`)

**Zero-Downtime Deployment Strategy**:

```yaml
jobs:
  deploy:
    steps:
      - name: Fetch latest AMI ID
        run: |
          AMI_ID=$(aws ec2 describe-images \
            --filters "Name=name,Values=webapp-*" \
            --query 'sort_by(Images, &CreationDate)[-1].ImageId' \
            --output text)

      - name: Create new Launch Template version
        run: |
          aws ec2 create-launch-template-version \
            --launch-template-id $LT_ID \
            --launch-template-data file://new-lt-data.json

      - name: Start Instance Refresh
        run: |
          aws autoscaling start-instance-refresh \
            --auto-scaling-group-name $ASG_NAME \
            --preferences '{"MinHealthyPercentage":50,"InstanceWarmup":300}'
```

**Deployment Features**:
- **Blue-Green Strategy**: Maintains 50% healthy instances during updates
- **Health Check Integration**: Validates new instances before traffic routing
- **Rollback Capability**: Automatic rollback on deployment failures
- **Monitoring Integration**: Real-time deployment status tracking

## 📊 API Documentation

### Health Check Endpoint

#### `GET /healthz`

**Purpose**: Application and database health verification

**Request**:
```bash
curl -i http://localhost:3000/healthz
```

**Response Codes**:
- `200 OK`: Application and database healthy
- `400 Bad Request`: Invalid query parameters or payload
- `405 Method Not Allowed`: Non-GET method used
- `503 Service Unavailable`: Database connection failure

### User Management Endpoints

#### User Registration
```bash
# POST /v1/user
curl -i -X POST http://localhost:3000/v1/user \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe", 
    "username": "john@example.com",
    "password": "SecurePass123!"
  }'
```

**Features**:
- **Email Verification**: SNS-based verification email dispatch
- **Password Security**: bcrypt hashing with strong password requirements
- **Input Validation**: Zod schema validation with custom rules
- **Conflict Handling**: Duplicate username detection

#### User Profile Management
```bash
# GET /v1/user/:userId (Authenticated)
curl -i http://localhost:3000/v1/user/1 \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)"

# PUT /v1/user/:userId (Update Profile)
curl -i -X PUT http://localhost:3000/v1/user/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{
    "first_name": "Johnny",
    "last_name": "Doe",
    "password": "NewSecurePass123!"
  }'
```

### Product Management Endpoints

#### Product Operations
```bash
# Create Product (POST /v1/product)
curl -i -X POST http://localhost:3000/v1/product \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{
    "name": "Gaming Laptop",
    "description": "High-performance gaming laptop",
    "sku": "GAMING-001",
    "manufacturer": "TechCorp",
    "quantity": 25
  }'

# Get Product (GET /v1/product/:productId)
curl -i http://localhost:3000/v1/product/1

# Update Product (PUT /v1/product/:productId)
curl -i -X PUT http://localhost:3000/v1/product/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{
    "name": "Updated Gaming Laptop",
    "description": "Updated high-performance gaming laptop",
    "sku": "GAMING-001",
    "manufacturer": "TechCorp",
    "quantity": 30
  }'

# Partial Update (PATCH /v1/product/:productId)
curl -i -X PATCH http://localhost:3000/v1/product/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{"quantity": 20}'

# Delete Product (DELETE /v1/product/:productId)
curl -i -X DELETE http://localhost:3000/v1/product/1 \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)"
```

### Image Management Endpoints

```bash
# Upload Product Image
curl -i -X POST http://localhost:3000/v1/product/1/image \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -F "file=@product-image.jpg"

# Get Product Images
curl -i http://localhost:3000/v1/product/1/image

# Delete Product Image
curl -i -X DELETE http://localhost:3000/v1/product/1/image/1 \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)"
```

## 🗄️ Database Schema

### Prisma Schema Definition

```prisma
model users {
  id              Int         @id @default(autoincrement())  
  first_name      String
  last_name       String
  password        String
  username        String      @unique
  token           String      @default(uuid())
  validated       Int         @default(0)
  is_email_sent   Int         @default(0)
  account_created DateTime    @default(now())
  account_updated DateTime    @updatedAt
  rel_products    products[]   
}

model products {
  id                Int       @id @default(autoincrement())
  name              String
  description       String
  sku               String    @unique
  manufacturer      String
  quantity          Int
  date_added        DateTime  @default(now())  
  date_last_updated DateTime  @updatedAt
  owner_user_id     Int
  rel_images        images[] 
  rel_owner_user    users     @relation(fields: [owner_user_id], references: [id])
}

model images {
  id                  Int       @id @default(autoincrement())
  product_id          Int
  file_name           String
  date_added          DateTime  @default(now())
  s3_key              String
  rel_product_images  products  @relation(fields: [product_id], references: [id], onDelete: Cascade)  
}

model health_checks {
  id             Int      @id @default(autoincrement())
  check_datetime DateTime @default(now())
}
```

### Database Management Commands

```bash
# Development database setup
npm run bootstrap:dev        # Initialize database and user
npm run prisma:migrate:dev   # Create and apply migrations
npm run prisma:generate      # Generate Prisma client

# Production database management
npm run bootstrap:prod       # Production initialization
npm run prisma:migrate:deploy # Deploy migrations
npm run build               # Full production build

# Database utilities
npm run reset               # Reset database (development)
npx prisma studio          # Database GUI
npx prisma db seed          # Seed database (if configured)
```

## 📈 Monitoring & Observability

### CloudWatch Integration

**Metrics Collection**:
- **Application Metrics**: Custom StatsD metrics for API performance
- **System Metrics**: CPU, memory, disk utilization
- **Business Metrics**: User registrations, product operations

```javascript
// Custom metrics example
statsd.increment('webapp.api.user_registration.count');
statsd.timing('webapp.api.get_product.latency', duration);
statsd.timing('webapp.db.get_user_by_id.time', queryTime);
```

**Log Aggregation**:
- **Application Logs**: `/var/log/webapp.log`
- **System Logs**: `/var/log/syslog`
- **Log Groups**: `webapp-logs`, `system-logs`
- **Log Streams**: Per-instance identification

### Performance Monitoring

```javascript
// Request timing middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    const routeName = `${req.method.toLowerCase()}${req.route?.path?.replace(/[\/:]/g, "_")}`;
    
    // Metrics
    statsd.increment(`webapp.api.${routeName}.count`);
    statsd.timing(`webapp.api.${routeName}.latency`, duration);
    
    // Structured logging
    const logData = {
      method: req.method,
      endpoint: req.path,
      status: res.statusCode,
      duration
    };
    
    if (res.statusCode >= 500) {
      logger.error({ ...logData, message: "Internal server error" });
    } else if (res.statusCode >= 400) {
      logger.warn({ ...logData, message: "Client error" });
    } else {
      logger.info({ ...logData, message: "Request succeeded" });
    }
  });
  next();
});
```

## 🔐 Security Implementation

### Authentication & Authorization

**Basic Authentication**:
```javascript
export function extractCredentials(authHeader) {
  const base64Credentials = authHeader.split(" ")[1];
  return Buffer.from(base64Credentials, "base64").toString("utf-8").split(":");
}

export function headerCheck(req) {
  const authHeader = req.headers["authorization"];
  return authHeader && authHeader.startsWith("Basic ");
}
```

**Password Security**:
```javascript
export async function hashPassword(password) {
  const rounds = 10;
  return await bcrypt.hash(password, rounds);
}

export async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}
```

### Input Validation

**Zod Schema Validation**:
```javascript
export const userPostSchema = z.object({
  first_name: z.string().trim().toLowerCase().regex(/^[a-zA-Z]+$/),
  last_name: z.string().trim().toLowerCase().regex(/^[a-zA-Z]+$/),
  username: z.string().email().toLowerCase(),
  password: z.string().refine(isValidPassword, {
    message: "Password does not meet requirements"
  })
}).strict();

export const productPostSchema = z.object({
  name: z.string().trim().toLowerCase().regex(/^[a-zA-Z0-9\s]+$/),
  description: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  sku: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  manufacturer: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  quantity: z.number().int().min(0).max(100)
}).strict();
```

### Security Headers

```javascript
app.use((req, res, next) => {
  res.set({
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  next();
});
```

## 🧪 Testing Strategy

### Comprehensive Test Suite

The `tests/test_a03.py` implements comprehensive API testing:

**Test Categories**:
- **Authentication Tests**: Valid/invalid credentials, authorization checks
- **User Management Tests**: Registration, profile updates, conflict handling
- **Product Management Tests**: CRUD operations, ownership validation
- **Image Management Tests**: Upload, retrieval, deletion
- **Error Handling Tests**: Invalid inputs, edge cases, security scenarios
- **HTTP Method Tests**: Method validation, unsupported endpoints

**Running Tests**:
```bash
# Full test suite with database reset
npm test

# Detailed test analysis
pytest -v tests/test_a03.py

# Test validation with pass/fail count
[ "$(pytest -v tests/test_a03.py | grep PASSED | wc -l)" -eq 35 ] \
  && echo "✅ All tests PASSED" \
  || echo "❌ Some tests FAILED"
```

**Test Fixtures & Validation**:
```python
class UserResponse(BaseModel):
    id: int
    first_name: str
    last_name: str
    username: str
    account_created: datetime
    account_updated: datetime

class ProductResponse(BaseModel):
    id: int
    name: str
    description: str
    sku: str
    manufacturer: str
    quantity: int
    date_added: datetime
    date_last_updated: datetime
    owner_user_id: int

def validate_response_model(response_data, model_class):
    try:
        model_class(**response_data)
        return True
    except Exception as e:
        print(f"Validation error: {e}")
        return False
```

## 🚀 Production Deployment

### Environment Configuration

**Development Environment**:
```bash
ENVIRONMENT=dev
DB_SPEC_ENVIRONMENT=dev
DATABASE_URL="postgresql://user:pass@localhost:5432/webapp_dev?schema=dev_schema"
```

**Production Environment**:
```bash
ENVIRONMENT=prod
DB_SPEC_ENVIRONMENT=prod
DATABASE_URL="postgresql://user:pass@prod-db.amazonaws.com:5432/webapp_prod?schema=prod_schema"
AWS_REGION=us-east-1
S3_BUCKET=webapp-prod-assets
SNS_TOPIC_ARN=arn:aws:sns:us-east-1:account:email-verification-prod
```

### Deployment Process

1. **Code Changes**: Development and testing
2. **Pull Request**: Automated CI validation
3. **Code Review**: Team review and approval
4. **Merge to Main**: Triggers AMI build pipeline
5. **AMI Creation**: Packer builds immutable infrastructure
6. **Deployment**: Rolling update with health checks
7. **Monitoring**: CloudWatch metrics and alerting

### Rolling Update Configuration

```bash
# Auto Scaling Group configuration
MinHealthyPercentage: 50     # Maintain 50% capacity during updates
InstanceWarmup: 300          # 5-minute warmup period
MaxBatchSize: 2              # Update 2 instances at a time
PauseTime: PT5M              # 5-minute pause between batches
```

## 🔧 Troubleshooting

### Common Issues

**Database Connection Issues**:
```bash
# Check database connectivity
pg_isready -h $DB_HOSTNAME -p $DB_PORT -U $DB_USERNAME

# Verify DATABASE_URL format
echo $DATABASE_URL
```

**Packer Build Failures**:
```bash
# Enable debug mode
AWS_PROFILE=dev packer build -debug webapp.pkr.hcl

# Check AWS credentials
aws sts get-caller-identity

# Validate Packer template
packer validate webapp.pkr.hcl
```

**Deployment Issues**:
```bash
# Check Auto Scaling Group status
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names $ASG_NAME

# Monitor instance refresh progress
aws autoscaling describe-instance-refreshes --auto-scaling-group-name $ASG_NAME
```

**Application Debugging**:
```bash
# Check service status
sudo systemctl status app.service

# View application logs
sudo tail -f /var/log/webapp.log

# Check system logs
sudo tail -f /var/log/syslog
```

## 📚 Additional Resources

### AWS Services Used
- **EC2**: Compute instances with Auto Scaling Groups
- **RDS**: PostgreSQL database with automated backups
- **S3**: Object storage for product images
- **CloudWatch**: Monitoring, logging, and alerting
- **SNS**: Email notification service
- **IAM**: Identity and access management
- **VPC**: Network isolation and security

### DevOps Tools
- **Packer**: Immutable infrastructure creation
- **GitHub Actions**: CI/CD pipeline automation
- **Prisma**: Database ORM and migration management
- **StatsD**: Metrics collection and aggregation
- **Winston**: Structured application logging

### Monitoring & Alerting
- **Custom Metrics**: API performance and business metrics
- **Health Checks**: Database connectivity and application health
- **Log Aggregation**: Centralized logging with CloudWatch
- **Alert Configuration**: Automated incident response

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and add tests
4. Run the full test suite: `npm test`
5. Commit your changes: `git commit -am 'Add amazing feature'`
6. Push to the branch: `git push origin feature/amazing-feature`
7. Open a Pull Request

## 📄 License

This project is licensed under the ISC License - see the LICENSE file for details.

## 👥 Support

For support and questions:
- Create an issue in the GitHub repository
- Review the troubleshooting section
- Check CloudWatch logs for runtime issues
- Verify environment configuration

---

*This documentation covers the complete lifecycle of the Node.js web application from development to production deployment using infrastructure-as-code principles and automated CI/CD pipelines.*
