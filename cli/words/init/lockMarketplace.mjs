// Where rederive.lock says the plugin comes from: what the project's settings record, else what rdv init would have written there.
export function lockMarketplace(settings, wire, described) {
  const own = settings?.extraKnownMarketplaces?.rederive;
  if (own !== undefined) return own;
  return wire?.settingsMarketplace ?? described;
}
