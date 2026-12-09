export function renderDecorSvg(name) {
  const svgs = {
    sleigh: `<svg class="sleigh-svg" viewBox="0 0 300 85">
      <circle cx="12" cy="56" r="2.2" fill="#ffd166"/><circle cx="26" cy="44" r="1.7" fill="#fff"/>
      <circle cx="40" cy="60" r="2.5" fill="#ffd166"/><circle cx="56" cy="48" r="1.6" fill="#4cc9f0"/>
      <line x1="145" y1="52" x2="262" y2="33" stroke="#ffd166" stroke-width="1.5" stroke-dasharray="3 2"/>
      <path d="M74 62 Q104 65 138 56 Q148 53 152 44 L145 44 Q141 51 131 53 L84 53 Q77 45 73 46 L78 55 Z" fill="#d62828"/>
      <path d="M82 53 L135 53 L131 44 L88 44 Z" fill="#a4161a"/>
      <rect x="92" y="36" width="12" height="9" rx="1.5" fill="#fcbf49"/><rect x="108" y="34" width="13" height="11" rx="1.5" fill="#06d6a0"/>
      <path d="M68 65 L146 65 Q155 65 158 58" fill="none" stroke="#ffd166" stroke-width="2.5" stroke-linecap="round"/>
      <g transform="translate(182,34)">
        <ellipse cx="22" cy="14" rx="13" ry="7" fill="#8d5524"/><path d="M32 10 L40 4 L43 7 L36 14 Z" fill="#8d5524"/>
        <line x1="14" y1="20" x2="11" y2="30" stroke="#6f4119" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="28" y1="20" x2="33" y2="29" stroke="#6f4119" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M38 4 L37 -4 M37 -1 L33 -4 M37 0 L41 -3" stroke="#fcbf49" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <circle cx="41" cy="5" r="1.4" fill="#111"/>
      </g>
      <g transform="translate(234,24)">
        <ellipse cx="22" cy="15" rx="14" ry="7.5" fill="#a0612a"/><path d="M33 11 L42 5 L45 8 L37 15 Z" fill="#a0612a"/>
        <line x1="14" y1="21" x2="10" y2="32" stroke="#7c481d" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="30" y1="21" x2="36" y2="31" stroke="#7c481d" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M40 5 L39 -4 M39 -1 L35 -4 M39 0 L43 -3" stroke="#fcbf49" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <circle cx="42" cy="6" r="1.5" fill="#111"/><circle class="rudolph-nose" cx="45.5" cy="8.5" r="3.2" fill="#ff2a2a"/>
      </g>
    </svg>`,
    boat: `<svg class="sint-boat-svg" viewBox="0 0 260 85">
      <path d="M24 54 L232 54 L208 72 L52 72 Z" fill="#5c3317" stroke="#3b1f0c" stroke-width="2"/>
      <path d="M36 54 L220 54" stroke="#f4a261" stroke-width="3"/>
      <rect x="74" y="35" width="106" height="19" rx="3" fill="#c1121f"/>
      <rect x="86" y="40" width="12" height="8" rx="1.5" fill="#ffd166"/><rect x="108" y="40" width="12" height="8" rx="1.5" fill="#ffd166"/>
      <rect x="130" y="40" width="12" height="8" rx="1.5" fill="#ffd166"/><rect x="152" y="40" width="12" height="8" rx="1.5" fill="#ffd166"/>
      <line x1="122" y1="8" x2="122" y2="35" stroke="#fff8f0" stroke-width="3"/>
      <rect x="124" y="10" width="26" height="5" fill="#ae2012"/><rect x="124" y="15" width="26" height="5" fill="#fff"/><rect x="124" y="20" width="26" height="5" fill="#005f73"/>
      <circle cx="192" cy="44" r="6" fill="#ffd6ba"/><path d="M187 40 L192 26 L197 40 Z" fill="#c1121f"/>
      <line x1="189" y1="34" x2="195" y2="34" stroke="#fcbf49" stroke-width="2"/><path d="M187 46 Q192 53 197 46 Z" fill="#fff"/>
      <path d="M8 75 Q45 70 82 75 T156 75 T230 75" fill="none" stroke="#90e0ef" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
    tree: `<svg class="decor-tree" viewBox="0 0 120 150">
      <rect x="50" y="122" width="20" height="24" rx="3" fill="#5c3a21"/>
      <polygon points="60,12 18,62 102,62" fill="#1b5e20"/><polygon points="60,36 12,92 108,92" fill="#237028"/><polygon points="60,62 6,125 114,125" fill="#2e7d32"/>
      <polygon points="60,2 63,10 72,10 65,15 67,23 60,18 53,23 55,15 48,10 57,10" fill="#ffd166"/>
      <circle cx="48" cy="48" r="4.5" fill="#ff4d4d"/><circle cx="72" cy="52" r="4.5" fill="#ffd166"/><circle cx="38" cy="78" r="5" fill="#4cc9f0"/>
      <circle cx="62" cy="74" r="5" fill="#ff4d4d"/><circle cx="82" cy="82" r="5" fill="#ffd166"/><circle cx="30" cy="110" r="5.5" fill="#ffd166"/>
      <circle cx="54" cy="106" r="5.5" fill="#4cc9f0"/><circle cx="78" cy="112" r="5.5" fill="#ff4d4d"/><circle cx="94" cy="116" r="4.5" fill="#ffd166"/>
    </svg>`,
    snowman: `<svg class="decor-snowman" viewBox="0 0 110 140">
      <circle cx="55" cy="104" r="30" fill="#fff" stroke="#d8e6f3" stroke-width="2"/><circle cx="55" cy="64" r="22" fill="#fff" stroke="#d8e6f3" stroke-width="2"/><circle cx="55" cy="34" r="15" fill="#fff" stroke="#d8e6f3" stroke-width="2"/>
      <line x1="34" y1="62" x2="10" y2="46" stroke="#5c3a21" stroke-width="3" stroke-linecap="round"/><line x1="76" y1="62" x2="100" y2="46" stroke="#5c3a21" stroke-width="3" stroke-linecap="round"/>
      <rect x="37" y="18" width="36" height="4" rx="2" fill="#222"/><rect x="43" y="4" width="24" height="15" rx="2" fill="#222"/><rect x="43" y="14" width="24" height="3" fill="#d62828"/>
      <circle cx="50" cy="31" r="2" fill="#222"/><circle cx="60" cy="31" r="2" fill="#222"/><polygon points="55,34 68,37 55,39" fill="#ff7b00"/>
      <rect x="41" y="46" width="28" height="6" rx="3" fill="#d62828"/><rect x="61" y="50" width="7" height="18" rx="2" fill="#d62828"/>
      <circle cx="55" cy="62" r="2.5" fill="#222"/><circle cx="55" cy="72" r="2.5" fill="#222"/><circle cx="55" cy="96" r="2.8" fill="#222"/><circle cx="55" cy="108" r="2.8" fill="#222"/>
    </svg>`,
    gifts: `<svg class="decor-gifts" viewBox="0 0 120 112">
      <rect x="12" y="58" width="46" height="44" rx="5" fill="#6366f1"/><rect x="10" y="52" width="50" height="10" rx="3" fill="#818cf8"/><rect x="30" y="52" width="10" height="50" fill="#fbbf24"/>
      <path d="M35 52 Q23 39 19 46 Q17 51 35 52 Z" fill="#fbbf24"/><path d="M35 52 Q47 39 51 46 Q53 51 35 52 Z" fill="#fbbf24"/>
      <rect x="62" y="68" width="44" height="34" rx="5" fill="#ec4899"/><rect x="60" y="63" width="48" height="9" rx="3" fill="#f472b6"/><rect x="80" y="63" width="9" height="39" fill="#38bdf8"/>
      <path d="M84.5 63 Q74 52 70 58 Q68 62 84.5 63 Z" fill="#38bdf8"/><path d="M84.5 63 Q95 52 99 58 Q101 62 84.5 63 Z" fill="#38bdf8"/>
      <rect x="34" y="24" width="38" height="30" rx="5" fill="#14b8a6"/><rect x="32" y="20" width="42" height="8" rx="3" fill="#2dd4bf"/><rect x="49" y="20" width="8" height="34" fill="#fde047"/>
    </svg>`,
    balloons: `<svg class="decor-balloons" viewBox="0 0 110 145">
      <path d="M36 74 Q32 108 54 138" fill="none" stroke="#cbd5e1" stroke-width="1.8"/>
      <path d="M74 68 Q78 105 56 138" fill="none" stroke="#cbd5e1" stroke-width="1.8"/>
      <path d="M55 54 Q55 98 55 138" fill="none" stroke="#cbd5e1" stroke-width="1.8"/>
      <ellipse cx="36" cy="48" rx="18" ry="24" fill="#38bdf8"/><ellipse cx="74" cy="44" rx="18" ry="24" fill="#f472b6"/><ellipse cx="55" cy="30" rx="20" ry="26" fill="#fbbf24"/>
      <circle cx="48" cy="22" r="4" fill="#fff" opacity="0.55"/><circle cx="30" cy="40" r="3.5" fill="#fff" opacity="0.5"/><circle cx="68" cy="36" r="3.5" fill="#fff" opacity="0.5"/>
    </svg>`
  };
  return svgs[name] || "";
}

export function mountAllDecor() {
  document.getElementById("sleighScene").innerHTML = renderDecorSvg("sleigh");
  document.getElementById("sintBoatScene").innerHTML = renderDecorSvg("boat");
  document.getElementById("decorSlotLeft").innerHTML = renderDecorSvg("tree") + renderDecorSvg("gifts");
  document.getElementById("decorSlotRight").innerHTML = renderDecorSvg("snowman") + renderDecorSvg("balloons");
}
