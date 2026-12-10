export function KnowledgeBootConstellation({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 130" aria-hidden focusable="false">
      <path d="M25 84 64 45 102 73 139 31 184 66" />
      <path d="M64 45 88 105 138 104 184 66" />
      <path d="M25 84 88 105 102 73" />
      <circle cx="25" cy="84" r="5" />
      <circle cx="64" cy="45" r="8" />
      <circle cx="102" cy="73" r="4" />
      <circle cx="139" cy="31" r="6" />
      <circle cx="184" cy="66" r="9" />
      <circle cx="88" cy="105" r="4" />
      <circle cx="138" cy="104" r="5" />
    </svg>
  )
}
