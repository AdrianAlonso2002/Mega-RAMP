/**
 * Tiny side-view chibi chase sprites for the minigame detail card.
 *
 * They are inline SVG so the whole decoration costs a few hundred bytes and
 * no extra bitmap requests. Limbs are animated with CSS transforms only.
 */

export interface ChaseRunner {
  id: "misi" | "rony" | "adri" | "pao";
  label: string;
  markup: string;
}

const outline = 'stroke="#17202b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';

const misi = `<svg class="mini-chase-svg" viewBox="0 0 64 48" aria-hidden="true" focusable="false">
  <defs><clipPath id="chase-misi-head"><ellipse cx="51.5" cy="19" rx="11" ry="9.5"/></clipPath></defs>
  <g class="chase-tail">
    <path d="M22 29C12 29 6 23 8 13c3 6 7 9 13 11" fill="#E0A45A" ${outline}/>
    <path d="M8 13c1 5 3 9 7 11-2-4-3-8-2-11z" fill="#3B3644"/>
  </g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.2s"><rect x="22" y="28" width="6" height="15" rx="3" fill="#F0E2CE" ${outline}/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.26s"><rect x="29" y="28" width="6" height="15" rx="3" fill="#6B5D55" ${outline}/></g>
  <ellipse cx="36" cy="27.5" rx="15" ry="9" fill="#F48FB1" ${outline}/>
  <path d="M24.5 31.5c6 2.6 16 2.6 22 0" fill="none" stroke="#C94F7E" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M26 23.8c5-2.7 12-3.2 18-1.7" fill="none" stroke="#FFC1D6" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>
  <g class="chase-limb chase-leg" style="--limb-delay:0s"><rect x="43" y="29" width="6" height="14" rx="3" fill="#F0E2CE" ${outline}/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.06s"><rect x="49" y="29" width="6" height="14" rx="3" fill="#6B5D55" ${outline}/></g>
  <g class="chase-head">
    <path d="M41.5 13 42.5 4l8.5 7z" fill="#3B3644" ${outline}/>
    <path d="M43.7 11.3 44.2 6.8l4.3 3.8z" fill="#C9929C"/>
    <path d="M44.3 10.6l2-1.4M44.8 11.5l1.2.2" fill="none" stroke="#FFF7EA" stroke-width=".8" stroke-linecap="round"/>
    <path d="M49 12.5 53 4l7.5 8z" fill="#3B3644" ${outline}/>
    <path d="M51.2 10.8 53 6.6l4 4z" fill="#C9929C"/>
    <path d="M52.4 10l1.6-1.2M53 10.8l1.2.2" fill="none" stroke="#FFF7EA" stroke-width=".8" stroke-linecap="round"/>
    <ellipse cx="51.5" cy="19" rx="11" ry="9.5" fill="#F0E2CE"/>
    <g clip-path="url(#chase-misi-head)">
      <ellipse cx="45.4" cy="11.4" rx="8.6" ry="5.2" fill="#3B3644"/>
      <path d="M50.2 9.4c2.2-1 4.4-.8 6.2.6-.8 2-2.4 3.2-4.8 3.6-1.4-.8-2-2.2-1.4-4.2z" fill="#3B3644"/>
      <ellipse cx="41.2" cy="20.4" rx="3.6" ry="5.6" fill="#D98A3A"/>
      <ellipse cx="53.6" cy="25.4" rx="6.8" ry="4.2" fill="#FFF9EF"/>
      <ellipse cx="57.8" cy="24.8" rx="4.6" ry="3.3" fill="#FFF9EF"/>
      <path d="M44.2 16.6c1.4 1.4 3 2.2 4.6 2.6M42.6 18.4c1.2 1.2 2.6 1.8 4 2.2" fill="none" stroke="#FFF9EF" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
    </g>
    <ellipse cx="51.5" cy="19" rx="11" ry="9.5" fill="none" ${outline}/>
    <g fill="#D98A3A"><circle cx="55.4" cy="25.4" r=".45"/><circle cx="57" cy="26.2" r=".45"/><circle cx="54.4" cy="26.4" r=".4"/></g>
    <path d="M58.8 21.4c1-.5 2.2-.4 3 .2l-1.2 2.1h-.8z" fill="#3B3644" stroke="#17202b" stroke-width="1" stroke-linejoin="round"/>
    <path d="M59.6 24.2c1 1.2 2.4 1.2 3.4 0" fill="none" stroke="#17202b" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="55.2" cy="18" rx="3.9" ry="4.3" fill="#49B0F2" stroke="#17202b" stroke-width="1.6"/>
    <ellipse cx="55.4" cy="18.2" rx="3" ry="3.3" fill="#8FD3FF"/>
    <ellipse cx="56" cy="18.2" rx="1.8" ry="2.7" fill="#17202b"/>
    <circle cx="54.7" cy="16.5" r="1.15" fill="#fff"/>
    <circle cx="56.6" cy="19.8" r=".5" fill="#fff" opacity=".85"/>
    <path d="M53 18.3c.2-2 1.4-3.4 3.1-3.5-1.3.7-2.2 1.9-2.4 3.5z" fill="#D6F0FF"/>
    <g fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".85">
      <path d="M60.2 25.2l3 .4M59.8 26l2.6 1.8M58.6 26.8l1.8 2.4"/>
      <path d="M53.8 24.2l-4.2-1.2M53.8 25.4l-4.6.2M54.2 26.6l-3.6 1.4" opacity=".7"/>
    </g>
  </g>
  <g class="chase-bow">
    <path d="M45.5 31.4c-.8 2-1.6 3.6-3.2 4.8M48 31.8c.8 1.8 1.8 3.2 3.4 4.2" fill="none" stroke="#B71C1C" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M44 27c-4-2-7 .4-6 3.8 1 3.4 5.2 2.8 7.6.6z" fill="#D32F2F" ${outline}/>
    <path d="M49 27c3.6-3 8-1.4 7 3-1 3.6-5.6 2.6-7.4.6z" fill="#C62828" ${outline}/>
    <circle cx="46.8" cy="30.2" r="2.5" fill="#B71C1C" ${outline}/>
    <path d="M42.5 28.2c1.8-.5 3.6.1 4.5 1" fill="none" stroke="#FF7A7A" stroke-width="1" stroke-linecap="round"/>
  </g>
</svg>`;

const rony = `<svg class="mini-chase-svg" viewBox="0 0 64 48" aria-hidden="true" focusable="false">
  <defs><clipPath id="chase-rony-head"><ellipse cx="51.5" cy="19" rx="11" ry="9.5"/></clipPath></defs>
  <g class="chase-tail">
    <path d="M22 29C12 29 6 23 8 13c3 6 7 9 13 11" fill="#E0A24A" ${outline}/>
    <path d="M8 13c1 5 3 9 7 11-2-4-3-8-2-11z" fill="#F6D08C"/>
  </g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.2s"><rect x="22" y="28" width="6" height="15" rx="3" fill="#C98B3E" ${outline}/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.26s"><rect x="29" y="28" width="6" height="15" rx="3" fill="#E0A24A" ${outline}/></g>
  <ellipse cx="36" cy="27.5" rx="15" ry="9" fill="#3E2A21" ${outline}/>
  <g fill="#B97C4E">
    <circle cx="27" cy="26" r="2.2"/><circle cx="25.4" cy="24.4" r="1"/><circle cx="28.6" cy="24.4" r="1"/>
    <circle cx="37.5" cy="30.5" r="2.2"/><circle cx="35.9" cy="28.9" r="1"/><circle cx="39.1" cy="28.9" r="1"/>
    <circle cx="44.5" cy="24.5" r="2"/><circle cx="43.1" cy="23.1" r=".9"/><circle cx="45.9" cy="23.1" r=".9"/>
  </g>
  <g fill="#6B422C"><circle cx="27" cy="26.4" r=".7"/><circle cx="37.5" cy="30.9" r=".7"/><circle cx="44.5" cy="24.9" r=".6"/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:0s"><rect x="43" y="29" width="6" height="14" rx="3" fill="#E0A24A" ${outline}/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.06s"><rect x="49" y="29" width="6" height="14" rx="3" fill="#C98B3E" ${outline}/></g>
  <g class="chase-head">
    <path d="M43.2 15.2l-3.6 1.2 2.6 1.8-3 2.2 3.8.4-2 2.8 4.2-.8z" fill="#E0A24A" ${outline}/>
    <path d="M41.6 13.2 41.2 4.4l9.4 7z" fill="#E0A24A" ${outline}/>
    <path d="M43.6 11.2l-.2-4.2 5.4 4z" fill="#D98F78"/>
    <path d="M43 9.4l-1 1.4M44 8.4l-.6 1" fill="none" stroke="#F6D08C" stroke-width=".9" stroke-linecap="round"/>
    <path d="M48.8 12.4 52.4 3l7.8 8z" fill="#E0A24A" ${outline}/>
    <path d="M50.8 10.4l2.2-4.2 4.2 4.8z" fill="#D98F78"/>
    <path d="M52.4 9.2l1.4-1.6M53 10l1.2-.2" fill="none" stroke="#F6D08C" stroke-width=".9" stroke-linecap="round"/>
    <path d="M49.2 8.2C48 4.6 48.6 2 51 1.4c-.2 2 .2 3.6 1 4.8.4-2.4 1.6-4.2 3.6-5-.4 2.4 0 4.4 1 6 .8-1.8 2.2-3.2 4.2-3.8-1 2-1.4 4-1.2 5.6z" fill="#EDB868" ${outline}/>
    <path d="M50.4 6.6c0-2 .6-3.4 1.6-4.4M52.6 7.2c.4-1.8 1.4-3.2 2.8-4M55.2 7.4c.8-1.4 1.8-2.2 3-2.6" fill="none" stroke="#F6D08C" stroke-width="1" stroke-linecap="round"/>
    <ellipse cx="51.5" cy="19" rx="11" ry="9.5" fill="#E0A24A"/>
    <g clip-path="url(#chase-rony-head)">
      <ellipse cx="46" cy="11.6" rx="8" ry="4.8" fill="#C98B3E"/>
      <ellipse cx="53" cy="24.6" rx="7" ry="4.8" fill="#F6D08C"/>
      <g fill="none" stroke="#F6D08C" stroke-width="1" stroke-linecap="round" opacity=".85">
        <path d="M46.4 11.2c2.4-1.8 5.4-2.6 8.4-2.2M44.4 14.8c2.6-2 5.8-3.2 9.2-3.2M48.6 13.6c2.6-.8 5.2-.6 7.4.4"/>
        <path d="M42.6 22.6c1.4 1.8 3.4 2.8 5.6 3.2M43.2 19.4c1.2 2.2 3 3.8 5.2 4.6" stroke="#C98B3E" opacity=".6"/>
      </g>
    </g>
    <ellipse cx="51.5" cy="19" rx="11" ry="9.5" fill="none" ${outline}/>
    <rect x="48.4" y="8" width="8.4" height="3.4" rx="1.7" fill="#8B5FA8" stroke="#17202b" stroke-width="1.6"/>
    <path d="M50 9.2h3.8" fill="none" stroke="#C6A0E0" stroke-width=".8" stroke-linecap="round"/>
    <path d="M46.2 26.4c2.8 3.6 6.8 3.8 10.2.8-1.4 3.2-3.6 5.4-5.4 5.4-2 0-4-2.2-4.8-6.2z" fill="#F6D08C" ${outline}/>
    <path d="M50 29.6v3M52.8 29.2v2.6" fill="none" stroke="#E0A24A" stroke-width="1" stroke-linecap="round"/>
    <ellipse cx="55.4" cy="18.2" rx="3.4" ry="3.7" fill="#2A1C15" stroke="#17202b" stroke-width="1.6"/>
    <ellipse cx="55.8" cy="18.4" rx="2.4" ry="2.8" fill="#120C0A"/>
    <circle cx="54.4" cy="16.8" r="1.15" fill="#fff"/>
    <circle cx="56.9" cy="19.6" r=".55" fill="#fff" opacity=".85"/>
    <path d="M49.2 17.4c1.4-2.2 3.6-3.4 5.8-3.2" fill="none" stroke="#F6D08C" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>
    <ellipse cx="60.6" cy="22" rx="2.2" ry="1.8" fill="#17202b"/>
    <ellipse cx="60" cy="21.4" rx=".8" ry=".45" fill="#fff" opacity=".55"/>
    <path d="M57.4 23.8c1.4 1.4 3 1.4 4.2.2" fill="none" stroke="#17202b" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M57.7 25.6c1-1 2.8-1 3.8.2.2 2-.8 3.6-2 3.6-1.2 0-2.1-1.6-1.8-3.8z" fill="#F07A9A" stroke="#17202b" stroke-width="1" stroke-linejoin="round"/>
    <path d="M59.6 26.4v2.2" fill="none" stroke="#D65A7A" stroke-width=".9" stroke-linecap="round"/>
  </g>
  <g class="chase-tag">
    <path d="M42.4 34.2c0-1.2 1-2.2 2.2-2.2.7 0 1.3.3 1.7.8.5-.7 1.4-1.2 2.4-1.2s1.9.5 2.4 1.2c.4-.5 1-.8 1.7-.8 1.2 0 2.2 1 2.2 2.2s-1 2.2-2.2 2.2c-.7 0-1.3-.3-1.7-.8-.5.7-1.4 1.2-2.4 1.2s-1.9-.5-2.4-1.2c-.4.5-1 .8-1.7.8-1.2 0-2.2-1-2.2-2.2z" fill="#A8DCEA" stroke="#17202b" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M43.6 29.8v2.2" fill="none" stroke="#7FC4D8" stroke-width="1.4" stroke-linecap="round"/>
    <g fill="#5E9FB2"><circle cx="45" cy="34.2" r=".55"/><circle cx="47.65" cy="34.2" r=".55"/><circle cx="50.3" cy="34.2" r=".55"/></g>
  </g>
</svg>`;

const adri = `<svg class="mini-chase-svg" viewBox="0 0 64 48" aria-hidden="true" focusable="false">
  <g class="chase-limb chase-arm" style="--limb-delay:0s"><path d="M30.2 24.8c0-1.2 1-2 2.3-2h.4c1.3 0 2.3.8 2.3 2v8.4c0 2.3-1 3.8-2.5 3.8s-2.5-1.5-2.5-3.8z" fill="#E0AD87" ${outline}/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.2s">
    <rect x="35" y="33" width="6" height="13" rx="3" fill="#3A312C" ${outline}/>
    <rect x="33" y="43" width="11" height="4.4" rx="2.2" fill="#2A2422" ${outline}/>
  </g>
  <path d="M35 23h12l2 14H32.8z" fill="#F7F7F2" ${outline}/>
  <g fill="none" stroke="#DAD6CC" stroke-width="1" stroke-linecap="round" opacity=".85">
    <path d="M36.6 24v11.6M39.2 24.6v11M41.8 24.6v11M45.6 24v11.6"/>
    <path d="M39 23.4c1.6 1.8 4 1.8 5.4 0"/>
    <path d="M34.6 35.4h13.2" opacity=".7"/>
  </g>
  <g class="chase-limb chase-leg" style="--limb-delay:0s">
    <rect x="42" y="34" width="6" height="12" rx="3" fill="#3A312C" ${outline}/>
    <rect x="41" y="43" width="11" height="4.4" rx="2.2" fill="#2A2422" ${outline}/>
  </g>
  <g class="chase-limb chase-arm" style="--limb-delay:-.2s"><path d="M43.2 24.8c0-1.2 1-2 2.3-2h.4c1.3 0 2.3.8 2.3 2v8.4c0 2.3-1 3.8-2.5 3.8s-2.5-1.5-2.5-3.8z" fill="#E0AD87" ${outline}/></g>
  <g class="chase-head">
    <ellipse cx="33.8" cy="17.4" rx="2.4" ry="3.2" fill="#D9A17C" ${outline}/>
    <path d="M33.8 16.2c.8.4 1 1.2.8 2.2" fill="none" stroke="#C08862" stroke-width="1" stroke-linecap="round"/>
    <circle cx="43.6" cy="15.6" r="10.6" fill="#E0AD87" ${outline}/>
    <g fill="#2C211B" ${outline}>
      <circle cx="37.4" cy="8.8" r="4.2"/><circle cx="43.4" cy="6.4" r="4.4"/><circle cx="49.6" cy="7.6" r="4.2"/>
      <circle cx="53.2" cy="11.8" r="3"/><circle cx="33.4" cy="13.8" r="3.7"/><circle cx="32.6" cy="19" r="3"/>
    </g>
    <g fill="#2C211B" ${outline}>
      <path d="M42.4 6.6C45.8 9.4 45.4 11.8 42.6 13.8 46.4 13.4 49.2 11.2 49.2 7.8z"/>
      <path d="M50.6 7.4C53.6 9.6 54.4 12.4 53.4 15.4 55.6 13.8 56 10.8 54.2 8.4z"/>
      <path d="M38.6 11.2c1.8 1.6 2 3.6.8 5.8 2.4-.4 4-2 4.4-4.4z"/>
    </g>
    <ellipse cx="43.4" cy="8.2" rx="9.8" ry="4.8" fill="#2C211B"/>
    <g fill="none" stroke="#5C4335" stroke-width="1.1" stroke-linecap="round" opacity=".75">
      <path d="M37.6 6.4c1.8-1 3.8-.8 5 .6M43.4 4.2c1.8-.4 3.4.4 4.2 1.8M48.6 5.6c1.6.2 2.8 1.2 3.4 2.8"/>
      <path d="M34.4 11.8c1.4-1.6 3.2-2.2 5-1.8M39 10.4c1.6-1.2 3.6-1.2 5 .2M51.4 9.6c1.2-.2 2.2.4 2.8 1.4"/>
      <path d="M32.8 16.6c.8-1.2 2-1.6 3.2-1.2M44.2 8.8c1.2 1 1.8 2.2 1.8 3.6"/>
    </g>
    <path d="M44.6 12.8c2.2-2 5.2-2.4 7.6-1" fill="none" stroke="#241A15" stroke-width="2.3" stroke-linecap="round"/>
    <ellipse cx="49.4" cy="17.2" rx="3.8" ry="4.2" fill="#fff" stroke="#17202b" stroke-width="1.6"/>
    <circle cx="50.4" cy="17.4" r="2.2" fill="#5B3A23"/>
    <circle cx="50.8" cy="17.5" r="1.1" fill="#17202b"/>
    <circle cx="49.3" cy="16.1" r="1" fill="#fff"/>
    <circle cx="51.2" cy="18.6" r=".4" fill="#fff" opacity=".8"/>
    <path d="M52.8 19.6c.9.7 1.9.7 2.7.1" fill="none" stroke="#17202b" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M46.2 21c2.4-1.4 5.4-1.2 7.1.3.5 2.3-1 4.1-3.3 4.3-2.4.2-3.9-1.6-3.8-4.6z" fill="#6E3327" ${outline}/>
    <path d="M47.5 20.8c1.9-.6 4-.4 5.5.5l-.4 1c-1.7-.6-3.4-.7-4.9-.2z" fill="#fff"/>
    <path d="M47.7 23.6c1.7 1.4 4 1.4 5.5 0-.5 1.9-1.8 2.8-3.1 2.8-1.4 0-2.3-1-2.4-2.8z" fill="#D96B76"/>
  </g>
</svg>`;

const pao = `<svg class="mini-chase-svg" viewBox="0 0 64 48" aria-hidden="true" focusable="false">
  <path d="M46.4 3.4C38.6 3.2 31.6 7.4 28.2 14.2 25.8 19.2 25.4 25.4 26.8 30.6 27.5 33.2 29 35.4 31.4 36.4 30.8 34.2 31.2 32.2 32.6 30.4 33.2 32.2 34.2 33.6 35.8 34.4 36.2 33.8 36.8 32.8 37.2 31.6 38.8 28.6 39.2 24.4 37.8 19.4 36.8 15.2 37.6 11.6 40.4 8.8 42.4 6.8 44.6 5.6 46.4 3.4Z" fill="#3A2C25" ${outline}/>
  <g fill="none" stroke="#6A4E3E" stroke-width="1.1" stroke-linecap="round" opacity=".55">
    <path d="M43.4 5.6C35.8 8.4 31 14.6 29.6 22.2M36.4 10.6C32.4 15.6 30.6 22 31.4 28.8"/>
  </g>
  <g class="chase-limb chase-arm" style="--limb-delay:-.2s"><path d="M30.2 24.8c0-1.2 1-2 2.3-2h.4c1.3 0 2.3.8 2.3 2v8.4c0 2.3-1 3.8-2.5 3.8s-2.5-1.5-2.5-3.8z" fill="#F4C6A8" ${outline}/></g>
  <g class="chase-limb chase-leg" style="--limb-delay:-.2s">
    <rect x="35" y="33" width="6" height="12" rx="3" fill="#C9B797" ${outline}/>
    <rect x="33" y="42.4" width="11" height="4.4" rx="2.2" fill="#FFFFFF" ${outline}/>
  </g>
  <path d="M35 23h12l2 14H32.8z" fill="#C18FF0" ${outline}/>
  <g fill="none" stroke="#A968E0" stroke-width="1" stroke-linecap="round" opacity=".85">
    <path d="M36.5 24v11.6M41.5 24.4v11.2"/>
    <path d="M38.5 23.6c1.8 2.2 4.4 2.2 6 0"/>
    <path d="M34.6 35.4h13.2" opacity=".7"/>
  </g>
  <g class="chase-limb chase-leg" style="--limb-delay:0s">
    <rect x="42" y="34" width="6" height="11" rx="3" fill="#C9B797" ${outline}/>
    <rect x="42.6" y="36" width="4.6" height="4.6" rx="1" fill="#C2AE8C" stroke="#9E8A68" stroke-width="1"/>
    <rect x="41" y="42.4" width="11" height="4.4" rx="2.2" fill="#FFFFFF" ${outline}/>
    <path d="M42.4 45.4h8.2M44.4 43.4h2M47.2 43.4h2" fill="none" stroke="#CBD5E1" stroke-width=".9" stroke-linecap="round"/>
  </g>
  <g class="chase-limb chase-arm" style="--limb-delay:0s"><path d="M43.2 24.8c0-1.2 1-2 2.3-2h.4c1.3 0 2.3.8 2.3 2v8.4c0 2.3-1 3.8-2.5 3.8s-2.5-1.5-2.5-3.8z" fill="#F4C6A8" ${outline}/></g>
  <g class="chase-head">
    <ellipse cx="33.6" cy="17" rx="2.4" ry="3.2" fill="#F4C6A8" ${outline}/>
    <path d="M33.6 15.8c.8.4 1 1.2.8 2.2" fill="none" stroke="#D99B7C" stroke-width="1" stroke-linecap="round"/>
    <circle cx="43.6" cy="15.4" r="10.8" fill="#F4C6A8" ${outline}/>
    <g fill="#3A2C25" ${outline}>
      <path d="M42.6 6.4C46 8.8 46.2 12 43.4 14.4 47 13.8 49.4 11.4 49.4 7.6z"/>
      <path d="M45.4 6.2C47.8 8.2 48.2 10.4 47.6 12.6 49.8 12 51.4 10.2 51.2 7.4z"/>
      <path d="M50.4 7.2C53.8 9.6 54.6 12.6 53.4 15.8 55.8 14 56.2 10.8 54.4 8.2z"/>
      <path d="M37.6 6C34.4 8.2 32.6 11.4 32.2 15.4 32 17.4 32.6 19 33.8 20.2 34.2 17.8 35.4 16 37.2 14.8 38.8 13.8 39.8 12.2 40 10.2z"/>
    </g>
    <path d="M32.8 18.6C31.2 11.4 35.6 3.8 43.6 3.4 50.4 3.2 55.2 6.8 56 12.4 54.2 11 51.8 10.4 49.6 10.8 47.4 9.2 44.6 9 42.3 10.2 40.2 9 37.5 9.2 35.7 10.8 34.6 12.6 33.4 15.2 32.8 18.6Z" fill="#3A2C25"/>
    <path d="M32.8 18.6C31.2 11.4 35.6 3.8 43.6 3.4 50.4 3.2 55.2 6.8 56 12.4" fill="none" stroke="#17202b" stroke-width="2" stroke-linecap="round"/>
    <g fill="none" stroke="#6A4E3E" stroke-width="1" stroke-linecap="round" opacity=".55">
      <path d="M36.4 7c2.2-2 5-3 8-3.2M41 5.2c2.4-.6 4.8-.2 6.8 1.2M35 11.4c1.4-2 3.4-3.2 5.6-3.8"/>
      <path d="M46.6 5.4c2.4.4 4.4 1.6 5.8 3.4M52.4 10.6c1.2.6 2 1.6 2.4 2.8M33.4 15c.4-1.6 1.2-2.8 2.4-3.6"/>
    </g>
    <path d="M44.8 11.8c2.4-1.9 5.4-1.8 7.4.1" fill="none" stroke="#2E211B" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="49.2" cy="17.4" rx="3.7" ry="4.1" fill="#fff" stroke="#17202b" stroke-width="1.6"/>
    <circle cx="50.2" cy="17.6" r="2.1" fill="#5A3A24"/>
    <circle cx="50.6" cy="17.7" r="1" fill="#17202b"/>
    <circle cx="49.2" cy="16.3" r=".9" fill="#fff"/>
    <path d="M52.6 16.4l1.8-.8M52.6 17.8l2-.2" fill="none" stroke="#2E211B" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M52.8 19.8c.8.6 1.8.6 2.6.1" fill="none" stroke="#17202b" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M46.2 21.2c2.4-1.4 5.4-1.2 7.1.3.5 2.3-1 4.1-3.3 4.3-2.4.2-3.9-1.6-3.8-4.6z" fill="#7A3B45" ${outline}/>
    <path d="M47.5 21c1.9-.6 4-.4 5.5.5l-.4 1c-1.7-.6-3.4-.7-4.9-.2z" fill="#fff"/>
    <path d="M47.7 23.8c1.7 1.4 4 1.4 5.5 0-.5 1.9-1.8 2.8-3.1 2.8-1.4 0-2.3-1-2.4-2.8z" fill="#E07A86"/>
  </g>
</svg>`;

export const CHASE_RUNNERS: readonly ChaseRunner[] = [
  { id: "misi", label: "Misi", markup: misi },
  { id: "rony", label: "Rony", markup: rony },
  { id: "adri", label: "Adri", markup: adri },
  { id: "pao", label: "Pao", markup: pao },
];

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Clockwise rounded-rectangle motion path for the detail card border.
 * Coordinates are relative to the track box; the four runners share it.
 */
export function chasePath(width: number, height: number, radius = 24): string {
  const w = Math.max(0, round(width));
  const h = Math.max(0, round(height));
  const r = round(Math.max(0, Math.min(radius, w / 2, h / 2)));
  return (
    `path("M ${r} 0 H ${round(w - r)} A ${r} ${r} 0 0 1 ${w} ${r} ` +
    `V ${round(h - r)} A ${r} ${r} 0 0 1 ${round(w - r)} ${h} ` +
    `H ${r} A ${r} ${r} 0 0 1 0 ${round(h - r)} ` +
    `V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z")`
  );
}

/**
 * Offsets (seconds of the 14 s loop) behind the leader:
 * Misi leads, Rony is almost biting her, then a wider gap before the
 * Adri + Pao pair, which keeps the same tight spacing.
 */
const CHASE_OFFSETS = [0, 0.14, 0.56, 0.7];

/** Decorative layer: Misi ahead, then Rony, Adri and Pao chasing behind. */
export function chaseMarkup(): string {
  const runners = CHASE_RUNNERS.map((runner, index) => {
    // Negative delays spread the pack around the loop without a JS clock.
    const delay = -(2.8 - CHASE_OFFSETS[index]);
    return (
      `<div class="mini-chase-runner" style="--chase-delay:${delay.toFixed(2)}s">` +
      `<div class="mini-chase-anchor"><div class="mini-chase-pose">${runner.markup}</div></div>` +
      `</div>`
    );
  }).join("");
  return `<div class="mini-chase" data-mini-chase aria-hidden="true">${runners}</div>`;
}
