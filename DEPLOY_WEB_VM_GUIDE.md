# Xora Web - OVH Single-VM Deployment Guide

This guide deploys the web stack from `xora-web` repository.

## Stack

- `promptchain-web` only
- Local bind on VM: `127.0.0.1:3000`
- Public access via reverse proxy host `app.example.com`

## 1) VM repo setup

```bash
mkdir -p /opt/xora
cd /opt/xora
git clone <repo-url> xora-web
cd xora-web
git checkout production
```

## 2) Configure env

```bash
cp .env.prod.example .env.prod
```

Set at minimum:

- `NEXT_PUBLIC_API_URL=https://api.example.com`
- `NEXT_PUBLIC_TRADING_API_URL=https://trading.example.com`
- `NEXT_PUBLIC_N8N_URL=https://editor.example.com`
- `XORA_WEB_IMAGE=ghcr.io/<owner>/xora-web:latest`

## 3) Deploy web stack

```bash
docker compose --project-name xora-web \
  --env-file .env.prod \
  -f docker-compose.prod-vm.yml \
  config > /tmp/xora-web-stack-config.yaml

docker compose --project-name xora-web \
  --env-file .env.prod \
  -f docker-compose.prod-vm.yml \
  up -d --force-recreate promptchain-web
```

## 4) Reverse proxy route

- `app.example.com` -> `http://127.0.0.1:3000`

## 5) Health check

```bash
curl -I http://127.0.0.1:3000
```
