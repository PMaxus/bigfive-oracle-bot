// Big Five Oracle - Work workflow, code node "Implant data in object1".
// Merges finished artifacts into the user's single artifacts JSON, grouped by
// internal user id.

const selectedUsers = $input.all().map(item => item.json);
const requests = $('UpdateWork').all().map(item => item.json);

// 1. РЎРѕР±РёСЂР°РµРј РїРѕ user_internal_id С‚РµРєСѓС‰РёРµ user rows
const userById = new Map();
for (const user of selectedUsers) {
  if (!userById.has(user.user_internal_id)) {
    userById.set(user.user_internal_id, user);
  }
}

// 2. Р“СЂСѓРїРїРёСЂСѓРµРј Р·Р°СЏРІРєРё РїРѕ user_internal_id
const requestsByUser = new Map();
for (const req of requests) {
  const userId = req.user_internal_id;
  if (!requestsByUser.has(userId)) {
    requestsByUser.set(userId, []);
  }
  requestsByUser.get(userId).push(req);
}

// 3. Р”Р»СЏ РєР°Р¶РґРѕРіРѕ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ СЃРѕР±РёСЂР°РµРј РЅРѕРІС‹Р№ snapshot
const output = [];

for (const [userId, reqs] of requestsByUser.entries()) {
  const userRow = userById.get(userId);
  if (!userRow) continue;

  const currentArtifacts = userRow.oracle_artifacts?.oracle_artifacts ?? [];
  const artifactMap = new Map(
    currentArtifacts.map(item => [item.key, item])
  );

  for (const req of reqs) {
    const payload = req.payload;
    if (payload?.key) {
      artifactMap.set(payload.key, payload);
    }
  }

  output.push({
    json: {
      telegram_id: userRow.telegram_id,
      user_internal_id: userId,
      oracle_artifacts: {
        oracle_artifacts: Array.from(artifactMap.values())
      },
      request_ids: reqs.map(r => r.id),
      updated_at: new Date().toISOString(),
      last_processed_at: new Date().toISOString()
    }
  });
}

return output;
