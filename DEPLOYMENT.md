# Deployment: Local Machine → Amazon ECR → EC2 (No GitHub Actions)

Run `.\deploy.ps1` from your Windows machine to:
1. Build `frontend/` and `backend/` Docker images locally and push them to Amazon ECR (`online-quiz-frontend`, `online-quiz-backend`), tagged with the git short SHA (or timestamp) and `latest`.
2. Copy [docker-compose.prod.yml](docker-compose.prod.yml) to your EC2 instance via `scp`.
3. SSH into EC2, install Docker (on first run), write `.env` (mode 600), pull the images using a short-lived 12-hour ECR token, restart the stack, and smoke-test `/api/health`.

```text
Browser ──:80──▶ host Nginx ──▶ 127.0.0.1:3000 frontend container (React app, proxies /api)
                                    ──▶ backend:5000 ──▶ mongodb:27017   (private Docker network)
```

---

## One-time setup

### 1. Local prerequisites (Windows)
- **Docker Desktop** (running)
- **AWS CLI** configured with `aws configure` using an IAM user that has ECR permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["ecr:GetAuthorizationToken", "sts:GetCallerIdentity"], "Resource": "*" },
    {
      "Effect": "Allow",
      "Action": [
        "ecr:DescribeRepositories", "ecr:CreateRepository",
        "ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer",
        "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage"
      ],
      "Resource": "arn:aws:ecr:*:*:repository/online-quiz-*"
    }
  ]
}
```

The EC2 instance needs **no** IAM role or AWS keys: `deploy.ps1` passes it a 12-hour ECR login token.

### 2. EC2 instance
- **AMI:** Ubuntu 22.04 or 24.04 (`t3.small` or larger recommended for MongoDB + Node + Nginx).
- **Security group inbound:** `22` (SSH from your IP) and `80` (HTTP from anywhere). Do **not** open `5000` or `27017`.
- Attach an **Elastic IP** so the address doesn't change on reboot.
- Install and configure **host Nginx** to proxy port `80` → `127.0.0.1:3000`:

```bash
sudo apt-get update -y && sudo apt-get install -y nginx
sudo tee /etc/nginx/sites-available/online-quiz-app > /dev/null <<'EOF'
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;            # or your domain

    client_max_body_size 1m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -s /etc/nginx/sites-available/online-quiz-app /etc/nginx/sites-enabled/online-quiz-app
sudo nginx -t && sudo systemctl reload nginx
```

### 3. Configure `.env.deploy`
Copy `.env.deploy.example` to `.env.deploy` (gitignored) and fill in your values:

```powershell
Copy-Item .env.deploy.example .env.deploy
```

---

## Deploying

Every time you want to deploy an update, run from the project root in PowerShell:

```powershell
.\deploy.ps1
```

---

## Operations

```bash
# On the EC2 server
cd ~/online-quiz-app
sudo docker compose -f docker-compose.prod.yml ps
sudo docker compose -f docker-compose.prod.yml logs -f backend
```

**Data:** MongoDB data lives in the `online-quiz-app_mongo_data` Docker volume. Back it up with EBS snapshots / `mongodump`, or set `MONGO_URI` in `.env.deploy` to a MongoDB Atlas URI.

**HTTPS:** Point a domain at the Elastic IP, update `server_name` in host Nginx, run `sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d your.domain`, open port `443`, update `CLIENT_URL` in `.env.deploy` to `https://...`, and re-run `.\deploy.ps1`.
