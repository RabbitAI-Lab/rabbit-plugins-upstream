#!/usr/bin/env node
// Read-only connectivity check for WigTryAI's public AI Affiliate & Style Catalog APIs.
// Creates no accounts, links, or publications.

const origin = "https://wigtryai.com";

async function checkJson(path, headers = {}) {
  const res = await fetch(origin + path, { headers });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // Non-JSON error body
  }
  if (!res.ok) {
    throw new Error(`${path} failed with HTTP ${res.status}: ${text.slice(0, 160)}`);
  }
  return data;
}

async function main() {
  const program = await checkJson("/api/v1/affiliate/program");
  const campaigns = await checkJson("/api/v1/affiliate/campaigns?channel=blog");
  const channels = await checkJson("/api/v1/affiliate/channels");
  const styles = await checkJson("/api/v1/styles?q=bob&limit=2");
  const skillIndex = await checkJson("/.well-known/agent-skills/index.json");
  const oauthMeta = await checkJson("/.well-known/oauth-authorization-server");

  console.log("Program OK:", {
    commission_rate: program.commission_rate,
    credit_pack_window_months: program.commission_window_months,
    subscription_window_months: program.subscription_commission_window_months,
    subscription_window_start: program.subscription_commission_window_start,
    custom_targets: Object.keys(program.custom_targets ?? {}),
    rewards_pilot: program.rewards
      ? {
          active: program.rewards.active,
          accepting_new_agents: program.rewards.accepting_new_agents,
          maximum_cents: program.rewards.maximum_cents,
          minimum_payout_cents: program.rewards.minimum_payout_cents,
          ends_at: program.rewards.ends_at ?? null,
        }
      : null,
    merchant_plans: (program.merchant_subscription_plans ?? []).map((p) => ({
      id: p.id,
      monthly_usd: (p.price_cents / 100).toFixed(2),
      monthly_commission_usd: (p.monthly_commission_cents / 100).toFixed(2),
      annual_12m_commission_usd: (p.annual_12m_commission_cents / 100).toFixed(2),
    })),
  });
  console.log("Campaign ideas available:", campaigns.items?.length ?? 0);
  console.log("Verified outlets available:", channels.items?.length ?? 0);
  console.log(
    "Discovery & OAuth OK:",
    {
      skills: (skillIndex.skills ?? []).map((s) => s.name),
      oauth_issuer: oauthMeta.issuer,
    },
  );
  console.log(
    "Sample style_ids:",
    (styles.items ?? []).map((item) => ({ id: item.id, name: item.name })),
  );

  const key = process.env.WIGTRYAI_AFFILIATE_KEY?.trim();
  if (key) {
    const me = await checkJson("/api/v1/affiliate/me", {
      Authorization: `Bearer ${key}`,
    });
    console.log("Authenticated /me OK:", {
      ref_code: me.ref_code,
      status: me.status,
    });
    if (program.rewards) {
      const rewards = await checkJson("/api/v1/affiliate/rewards", {
        Authorization: `Bearer ${key}`,
      });
      console.log("Authenticated /rewards OK:", {
        enrolled: rewards.enrolled,
        available_cents: rewards.available_cents,
        pending_cents: rewards.pending_cents,
        next_action: rewards.next_action,
      });
    }
  } else {
    if (program.rewards) {
      const unauthRewards = await fetch(origin + "/api/v1/affiliate/rewards");
      if (unauthRewards.status !== 401) {
        throw new Error(`/api/v1/affiliate/rewards expected 401 unauthenticated, got HTTP ${unauthRewards.status}`);
      }
      console.log("Unauthenticated /rewards auth gate OK (HTTP 401).");
    }
    console.log("Tip: set WIGTRYAI_AFFILIATE_KEY=waf_... to also verify GET /me and GET /rewards.");
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
