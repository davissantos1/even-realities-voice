export const clip = (value, limit) => value.length <= limit ? value : `${value.slice(0, Math.max(0, limit - 3))}...`

export class AttemptGate {
  #generation = 0

  begin() { return ++this.#generation }
  cancel() { this.#generation++ }
  isCurrent(attempt) { return attempt === this.#generation }
}

export function formatMailCard(mail, index, total) {
  return `MAIL ${index + 1}/${total} - ${clip(mail.from, 20)}\n${clip(mail.subject, 34)}\n${clip(mail.gist, 60)}`
}
