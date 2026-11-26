export function clip(value: string, limit: number): string
export class AttemptGate {
  begin(): number
  cancel(): void
  isCurrent(attempt: number): boolean
}
export function formatMailCard(mail: { from: string; subject: string; gist: string }, index: number, total: number): string
