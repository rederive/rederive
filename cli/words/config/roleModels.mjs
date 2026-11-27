// The model every role shares, shown for agents.all.model: that model when every one is the same, mixed when they differ.
export function roleModels(models) {
  return models.length && models.every((m) => m === models[0]) ? models[0] : 'mixed';
}
