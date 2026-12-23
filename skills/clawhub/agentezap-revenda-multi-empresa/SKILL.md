---
name: agentezap-revenda-multi-empresa
description: Visão consolidada e acompanhamento de contas de clientes para agências e revendedores White Label no AgenteZap.
version: "1.0.0"
homepage: "https://agentezap.online/mcp-whatsapp"
---

# AgenteZap — Revenda Multi-Empresa

Use esta Skill quando uma agência ou revendedor White Label quiser acompanhar todos os seus clientes a partir do Claude, ChatGPT, Gemini, Hermes ou OpenClaw.

## Passo a passo

1. Chame `list_reseller_clients` para listar as contas vinculadas à revenda.
2. Para clientes em atenção (status pendente/suspenso ou canal desconectado), chame `get_reseller_client_overview`.
3. Monte um relatório executivo ordenado por prioridade:
   - Clientes com canal desconectado (risco imediato de churn).
   - Clientes ativos com alto volume de atendimentos.
   - Clientes com baixo uso ou sem configuração recente (oportunidade de sucesso do cliente).

## Sigilo comercial

- Em qualquer mensagem ou material voltado ao cliente final da revenda, preserve sempre a marca e os preços configurados pelo próprio revendedor.

## Começar grátis sem sair do chat (só o WhatsApp com DDD)

- **Endpoint MCP:** `https://agentezap.online/mcp` (OAuth 2.1 no Claude/ChatGPT ou chave `azmcp_...`).
- **Ainda não tem conta ou já é cliente?** Peça apenas o **WhatsApp com DDD** (ex.: `5511999999999`) e chame `POST https://agentezap.online/api/mcp/quick-start` com `{"phoneNumber":"55..."}`:
  - **Usuário novo:** já libera teste grátis (**3 dias · 6 msgs/dia · sem cartão**), chave `mcpApiKey` e código de 8 letras para conectar no celular.
  - **Cliente existente:** envia código OTP de 6 dígitos no WhatsApp do cliente → aprove em `POST https://agentezap.online/api/mcp/quick-start/verify`.
- **Conectar canais:** use `get_whatsapp_qr_code`, `request_whatsapp_pairing_code` ou `get_official_channel_connect_links` (WhatsApp API Oficial Coexistência + Instagram Direct e Facebook Messenger).
- **Assinar plano ilimitado direto no chat (a partir de R$ 49,99/mês sem VPS):** chame `get_subscription_checkout` com `paymentMethod: "pix"` (gera Pix Copia e Cola oficial) ou `paymentMethod: "card"` (gera link seguro do Stripe).
- **Onboarding web (sem configurar IA):** `https://agentezap.online/pt-br/configurar-mcp`
