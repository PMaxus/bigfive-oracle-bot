// Big Five Oracle - Main workflow, code node "Code in JavaScript"
// (an identical node "Code in JavaScript2" exists in the same workflow).
// Returns a stored artifact by the callback key from the Telegram button.

const rawKey =   $('BigFiveOracle').item.json.callback_query.data.split('/')[1] ?? '';

const artifactKey = String(rawKey)
  .replace(/^send[\/:_ -]?/, '')
  .trim();

const artifacts = $json.oracle_artifacts?.oracle_artifacts ?? [];

const foundArtifact = artifacts.find(item => item.key === artifactKey);

return {
  json: {
    value: foundArtifact?.value ?? null
  }
};
