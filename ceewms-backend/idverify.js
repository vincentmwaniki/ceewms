// Placeholder for official ID checks (does this name match this ID number?).
// This needs an approved agreement with the national registry (IPRS).
// Until then it checks nothing, so every ticket stays "unverified".
exports.verifyIdentity = async ({ name, idNumber }) => ({ result: "unverified", source: null });