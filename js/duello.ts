// Duello in Arena: un avversario alla volta al posto delle ondate, con vita infinita a scelta per entrambi.
const Duello = {
  specie: null, // avversario della partita in corso, null se si gioca a ondate
  infinita: false, attesa: 0,
  get attivo() { return !!this.specie; },
  get immortali() { return this.attivo && this.infinita; },
  get nome() { return this.scelta.selectedOptions[0].textContent; },

  init() {
    const scelta = this.scelta = $('avversario') as HTMLSelectElement, manichini = $('senzaNemici') as HTMLInputElement;
    const vita = [$('vitaInfinita'), $('vitaPausa')] as HTMLInputElement[];
    this.infinita = store.get('abisso_vitaInfinita', false);
    const aggiorna = () => {
      for (const v of vita) v.checked = this.infinita;
      vita[0].disabled = !scelta.value;
      $('play').textContent = scelta.value ? 'Inizia duello' : 'Scendi in campo';
    };
    for (const v of vita) v.onchange = () => { store.set('abisso_vitaInfinita', this.infinita = v.checked); aggiorna(); };
    // duello e manichini si escludono
    scelta.onchange = () => { if (scelta.value && manichini.checked) manichini.click(); aggiorna(); };
    manichini.addEventListener('change', () => { if (manichini.checked) scelta.value = ''; aggiorna(); });
    aggiorna();
  },
  imposta(specie) {
    this.specie = specie;
    this.attesa = .7;
    $('rigaVita').hidden = !specie;
  },
  update(dt) {
    if (G.enemies.some(e => !e.dead)) this.attesa = 2;
    else if ((this.attesa -= dt) <= 0) Game.spawn(this.specie);
  },
  stato() { return G.enemies.length ? `Nemici battuti ${G.kills}${this.infinita ? ' · Vita ∞' : ''}` : `Ritorno tra ${Math.ceil(this.attesa)} s`; }
} as GestioneDuello;
