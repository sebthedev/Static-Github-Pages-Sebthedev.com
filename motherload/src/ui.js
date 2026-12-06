import {
  APP_VERSION,
  MINERALS,
  UPGRADES,
  CONSUMABLES,
  FUEL_PRICE_PER_LITER,
  REPAIR_PRICE_PER_HP,
  formatMoney,
} from './constants.js';
import { hasSavedGame, saveSettings } from './save.js';

export class GameUI {
  constructor(game, settings, sound) {
    this.game = game;
    this.settings = settings;
    this.sound = sound;
    this.deferredInstallPrompt = null;

    this.els = {
      cash: document.getElementById('hud-cash'),
      depth: document.getElementById('hud-depth'),
      score: document.getElementById('hud-score'),
      cargoText: document.getElementById('hud-cargo-text'),
      cargoBtn: document.getElementById('hud-cargo-btn'),
      fuelFill: document.getElementById('bar-fuel-fill'),
      fuelVal: document.getElementById('bar-fuel-val'),
      hullFill: document.getElementById('bar-hull-fill'),
      hullVal: document.getElementById('bar-hull-val'),
      buildingPrompt: document.getElementById('building-prompt'),
      buildingPromptBtn: document.getElementById('building-prompt-btn'),
      fuelAlert: document.getElementById('fuel-alert'),
      fuelAlertText: document.getElementById('fuel-alert-text'),
      fuelAlertBtn: document.getElementById('fuel-alert-btn'),
      consumableBar: document.getElementById('consumable-bar'),
      modalBackdrop: document.getElementById('modal-backdrop'),
      modalTitle: document.getElementById('modal-title'),
      modalSubtitle: document.getElementById('modal-subtitle'),
      modalBody: document.getElementById('modal-body'),
      modalClose: document.getElementById('modal-close'),
      transmissionOverlay: document.getElementById('transmission-overlay'),
      transmissionCard: document.getElementById('transmission-card'),
      transmissionSender: document.getElementById('transmission-sender'),
      transmissionBonus: document.getElementById('transmission-bonus'),
      transmissionText: document.getElementById('transmission-text'),
      transmissionDismiss: document.getElementById('transmission-dismiss'),
      titleScreen: document.getElementById('title-screen'),
      btnContinue: document.getElementById('btn-continue'),
      btnNewGame: document.getElementById('btn-new-game'),
      btnInstallPwa: document.getElementById('btn-install-pwa'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      gameoverReason: document.getElementById('gameover-reason'),
      gameoverStats: document.getElementById('gameover-stats'),
      btnReloadSave: document.getElementById('btn-reload-save'),
      btnRestartNew: document.getElementById('btn-restart-new'),
      menuBtn: document.getElementById('hud-menu-btn'),
      stickZone: document.getElementById('stick-zone'),
      dpadZone: document.getElementById('dpad-zone'),
    };

    this._lastConsumableSig = '';
    const vBadge = document.getElementById('version-badge');
    if (vBadge) vBadge.textContent = APP_VERSION;
    this._bindEvents();
    this.applyControlMode();
    this._refreshTitleScreen();
  }

  _bindEvents() {
    this.els.modalClose.addEventListener('click', () => {
      this.game.closeModal();
    });

    this.els.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.els.modalBackdrop) {
        this.game.closeModal();
      }
    });

    this.els.buildingPromptBtn.addEventListener('click', () => {
      this.sound.unlock();
      if (this.game.nearBuilding) {
        this.game.openBuilding(this.game.nearBuilding.id);
      }
    });

    this.els.fuelAlertBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.game.useConsumable('reserveFuel');
    });

    this.els.cargoBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openCargoModal();
    });

    this.els.menuBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openSettingsModal();
    });

    this.els.transmissionDismiss.addEventListener('click', () => {
      this.els.transmissionOverlay.classList.add('hidden');
      this.game.paused = false;
    });

    this.els.btnContinue.addEventListener('click', () => {
      this.sound.unlock();
      if (this.game.tryLoadSavedGame()) {
        this.els.titleScreen.classList.add('hidden');
      } else {
        this.els.titleScreen.classList.add('hidden');
        this.game.startNewGame();
      }
    });

    this.els.btnNewGame.addEventListener('click', () => {
      this.sound.unlock();
      this.els.titleScreen.classList.add('hidden');
      this.game.startNewGame();
    });

    this.els.btnReloadSave.addEventListener('click', () => {
      this.sound.unlock();
      this.els.gameoverOverlay.classList.add('hidden');
      if (!this.game.tryLoadSavedGame()) {
        this.game.startNewGame();
      }
    });

    this.els.btnRestartNew.addEventListener('click', () => {
      this.sound.unlock();
      this.els.gameoverOverlay.classList.add('hidden');
      this.game.startNewGame();
    });

    // PWA Install prompt (Android Chrome / Desktop)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      this.els.btnInstallPwa.classList.remove('hidden');
    });

    this.els.btnInstallPwa.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      this.els.btnInstallPwa.classList.add('hidden');
    });
  }

  _refreshTitleScreen() {
    if (hasSavedGame()) {
      this.els.btnContinue.classList.remove('hidden');
    } else {
      this.els.btnContinue.classList.add('hidden');
    }
  }

  applyControlMode() {
    const isDpad = this.settings.controlMode === 'dpad';
    this.els.stickZone.classList.toggle('hidden', isDpad);
    this.els.dpadZone.classList.toggle('hidden', !isDpad);
  }

  handleGameEvent(type, data) {
    if (type === 'openModal') {
      this.renderShopModal(data.modal);
    } else if (type === 'closeModal') {
      this.els.modalBackdrop.classList.add('hidden');
    } else if (type === 'transmission') {
      this.showTransmission(data);
    } else if (type === 'gameover') {
      this.showGameOver(data.reason);
    }
  }

  updateHud() {
    const g = this.game;
    const maxFuel = g.getMaxFuel();
    const maxHull = g.getMaxHull();
    const fuelPct = Math.max(0, Math.min(100, (g.player.fuel / maxFuel) * 100));
    const hullPct = Math.max(0, Math.min(100, (g.player.hull / maxHull) * 100));

    this.els.cash.textContent = formatMoney(g.cash);
    this.els.depth.textContent = g.getDisplayDepth();
    this.els.depth.classList.toggle('glitch', g.altimeterGlitch || g.inHell);
    this.els.score.textContent = g.score.toLocaleString();
    this.els.cargoText.textContent = `${g.cargo.length}/${g.getMaxCargo()}`;
    this.els.cargoBtn.classList.toggle('full', g.cargo.length >= g.getMaxCargo());

    this.els.fuelFill.style.width = `${fuelPct.toFixed(1)}%`;
    this.els.fuelFill.classList.toggle('low', fuelPct <= 22);
    this.els.fuelVal.textContent = `${g.player.fuel.toFixed(1)}/${maxFuel}L`;

    // Natas boss fight white-hull-bar UI glitch!
    if (g.hullGlitchTimer > 0) {
      this.els.hullFill.style.width = '100%';
      this.els.hullFill.classList.add('glitched-white');
      this.els.hullVal.textContent = 'ERR/HP';
    } else {
      this.els.hullFill.classList.remove('glitched-white');
      this.els.hullFill.style.width = `${hullPct.toFixed(1)}%`;
      this.els.hullFill.classList.toggle('low', hullPct <= 28);
      this.els.hullVal.textContent = `${Math.ceil(g.player.hull)}/${maxHull}`;
    }

    // Surface building tap prompt
    if (g.nearBuilding && !g.activeModal && !g.gameOver) {
      this.els.buildingPrompt.classList.remove('hidden');
      const b = g.nearBuilding;
      let label = b.shortLabel;
      if (b.id === 'mineral') {
        label = g.cargo.length > 0 ? `SELL MINERALS (${formatMoney(g.getCargoValue())})` : 'MINERAL PROCESSOR';
      } else if (b.id === 'fuel') {
        const cost = Math.ceil((maxFuel - g.player.fuel) * FUEL_PRICE_PER_LITER);
        label = cost > 0 ? `REFUEL (${formatMoney(cost)})` : 'FUEL STATION';
      } else if (b.id === 'upgrade') {
        label = 'UPGRADE SHOP';
      } else if (b.id === 'repair') {
        label = 'REPAIR & ITEMS';
      }
      this.els.buildingPromptBtn.textContent = label;
    } else {
      this.els.buildingPrompt.classList.add('hidden');
    }

    // Fuel empty countdown warning
    if (g.fuelEmptyCountdown > 0 && !g.gameOver) {
      const rem = Math.max(0, 5.0 - g.fuelEmptyCountdown).toFixed(1);
      this.els.fuelAlert.classList.remove('hidden');
      this.els.fuelAlertText.textContent = `FUEL EMPTY! SELF-DESTRUCT IN ${rem}s`;
      this.els.fuelAlertBtn.classList.toggle('hidden', (g.items.reserveFuel || 0) <= 0);
    } else {
      this.els.fuelAlert.classList.add('hidden');
    }

    // Update consumable bar only when counts change
    const sig = Object.keys(CONSUMABLES)
      .map((k) => `${k}:${g.items[k] || 0}`)
      .join('|');
    if (sig !== this._lastConsumableSig) {
      this._lastConsumableSig = sig;
      this._renderConsumableBar();
    }
  }

  _renderConsumableBar() {
    const bar = this.els.consumableBar;
    bar.innerHTML = '';
    for (const spec of Object.values(CONSUMABLES)) {
      const count = this.game.items[spec.key] || 0;
      if (count <= 0) continue;
      const btn = document.createElement('button');
      btn.className = 'consumable-pill';
      btn.style.borderColor = spec.color;
      btn.innerHTML = `<span class="c-name">${spec.shortName}</span><span class="c-qty">x${count}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        this.game.useConsumable(spec.key);
      });
      bar.appendChild(btn);
    }
  }

  showTransmission(tr) {
    this.game.paused = true;
    this.els.transmissionCard.classList.toggle('eerie', Boolean(tr.eerie));
    this.els.transmissionSender.textContent = `'${tr.sender}'`;
    if (tr.bonus > 0) {
      this.els.transmissionBonus.textContent = `MILESTONE BONUS WIRED: +${formatMoney(tr.bonus)}`;
      this.els.transmissionBonus.classList.remove('hidden');
    } else {
      this.els.transmissionBonus.classList.add('hidden');
    }
    this.els.transmissionText.textContent = tr.text;
    this.els.transmissionOverlay.classList.remove('hidden');
  }

  showGameOver(reason) {
    this.els.gameoverReason.textContent = reason;
    this.els.gameoverStats.innerHTML = `
      <div>Max Depth: <strong>-${this.game.maxDepthFt.toLocaleString()} ft</strong></div>
      <div>Final Score: <strong>${this.game.score.toLocaleString()}</strong></div>
      <div>Cash on Hand: <strong>${formatMoney(this.game.cash)}</strong></div>
    `;
    this.els.btnReloadSave.classList.toggle('hidden', !hasSavedGame());
    this.els.gameoverOverlay.classList.remove('hidden');
  }

  // ---- Modals ----
  renderShopModal(modalId) {
    const g = this.game;
    this.els.modalBackdrop.classList.remove('hidden');

    if (modalId === 'fuel') {
      const maxFuel = g.getMaxFuel();
      const missing = Math.max(0, maxFuel - g.player.fuel);
      const fullCost = Math.ceil(missing * FUEL_PRICE_PER_LITER);
      this.els.modalTitle.textContent = 'Propellant Vendor 12000';
      this.els.modalSubtitle.textContent = `Cash: ${formatMoney(g.cash)}  •  Fuel: ${g.player.fuel.toFixed(1)} / ${maxFuel} L ($${FUEL_PRICE_PER_LITER}/L)`;

      this.els.modalBody.innerHTML = `
        <div class="shop-status-box">
          <div class="meter-label"><span>Fuel Tank Level</span><span>${Math.round((g.player.fuel / maxFuel) * 100)}%</span></div>
          <div class="big-meter"><div class="big-meter-fill fuel" style="width:${(g.player.fuel / maxFuel) * 100}%"></div></div>
        </div>
        <div class="fuel-grid">
          <button class="shop-btn" data-fuel="5" ${missing <= 0.01 || g.cash < 1 ? 'disabled' : ''}>Buy $5</button>
          <button class="shop-btn" data-fuel="10" ${missing <= 0.01 || g.cash < 1 ? 'disabled' : ''}>Buy $10</button>
          <button class="shop-btn" data-fuel="25" ${missing <= 0.01 || g.cash < 1 ? 'disabled' : ''}>Buy $25</button>
          <button class="shop-btn" data-fuel="50" ${missing <= 0.01 || g.cash < 1 ? 'disabled' : ''}>Buy $50</button>
          <button class="shop-btn primary full-span" data-fuel="full" ${missing <= 0.01 || g.cash < 1 ? 'disabled' : ''}>
            ${missing <= 0.01 ? 'Tank Full' : `Fill Tank (${formatMoney(Math.min(g.cash, fullCost))})`}
          </button>
        </div>
      `;

      this.els.modalBody.querySelectorAll('[data-fuel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.fuel === 'full' ? 'full' : Number(btn.dataset.fuel);
          g.buyFuel(val);
          this.renderShopModal('fuel');
        });
      });
      return;
    }

    if (modalId === 'mineral') {
      this.els.modalTitle.textContent = 'Mineral Processor 3000';
      this.els.modalSubtitle.textContent = `Cash: ${formatMoney(g.cash)}  •  Cargo: ${g.cargo.length}/${g.getMaxCargo()} (${g.getCargoWeightKg()} kg)`;

      const counts = new Map();
      for (const id of g.cargo) counts.set(id, (counts.get(id) || 0) + 1);
      const totalVal = g.getCargoValue();

      let rowsHtml = '';
      if (counts.size === 0) {
        rowsHtml = `<div class="empty-note">Your cargo bay is empty. Dig beneath Mars to harvest minerals!</div>`;
      } else {
        for (const [id, qty] of counts.entries()) {
          const m = MINERALS[id];
          rowsHtml += `
            <div class="cargo-row">
              <span class="mineral-dot" style="background:${m.color}"></span>
              <span class="cargo-name">${m.name}</span>
              <span class="cargo-qty">x${qty}</span>
              <span class="cargo-val">${formatMoney(m.value * qty)}</span>
            </div>
          `;
        }
      }

      this.els.modalBody.innerHTML = `
        <div class="cargo-list">${rowsHtml}</div>
        <button id="btn-sell-all" class="shop-btn primary full-span" ${totalVal <= 0 ? 'disabled' : ''}>
          ${totalVal > 0 ? `Sell All Minerals for ${formatMoney(totalVal)}` : 'No Minerals to Sell'}
        </button>
      `;

      const sellBtn = document.getElementById('btn-sell-all');
      if (sellBtn) {
        sellBtn.addEventListener('click', () => {
          g.sellAllCargo();
          this.renderShopModal('mineral');
        });
      }
      return;
    }

    if (modalId === 'upgrade') {
      this.els.modalTitle.textContent = 'Autobuy 2000 — Upgrades';
      this.els.modalSubtitle.textContent = `Available Cash: ${formatMoney(g.cash)}`;

      let html = '<div class="upgrade-list">';
      for (const [catKey, spec] of Object.entries(UPGRADES)) {
        const curIdx = g.upgrades[catKey];
        const cur = spec.tiers[curIdx];
        const next = spec.tiers[curIdx + 1];
        const canBuy = next && g.cash >= next.price;

        html += `
          <div class="upgrade-card">
            <div class="upgrade-info">
              <div class="upgrade-cat">${spec.label} <span class="tier-badge">Tier ${curIdx + 1}/${spec.tiers.length}</span></div>
              <div class="upgrade-cur">Current: <strong>${cur.name}</strong> (${cur.value} ${spec.unit})</div>
              <div class="upgrade-desc">${spec.desc}</div>
            </div>
            <div class="upgrade-action">
              ${
                next
                  ? `<button class="shop-btn ${canBuy ? 'primary' : ''}" data-upgrade="${catKey}" ${canBuy ? '' : 'disabled'}>
                      <div class="btn-title">${next.name}</div>
                      <div class="btn-sub">${next.value} ${spec.unit} • ${formatMoney(next.price)}</div>
                    </button>`
                  : `<div class="maxed-badge">MAXED</div>`
              }
            </div>
          </div>
        `;
      }
      html += '</div>';
      this.els.modalBody.innerHTML = html;

      this.els.modalBody.querySelectorAll('[data-upgrade]').forEach((btn) => {
        btn.addEventListener('click', () => {
          g.buyUpgrade(btn.dataset.upgrade);
          this.renderShopModal('upgrade');
        });
      });
      return;
    }

    if (modalId === 'repair') {
      const maxHull = g.getMaxHull();
      const missingHp = Math.ceil(maxHull - g.player.hull);
      const fullCost = missingHp * REPAIR_PRICE_PER_HP;

      this.els.modalTitle.textContent = 'Emendation Station 3500';
      this.els.modalSubtitle.textContent = `Cash: ${formatMoney(g.cash)}  •  Hull: ${Math.ceil(g.player.hull)}/${maxHull} HP ($${REPAIR_PRICE_PER_HP}/HP)`;

      let itemsHtml = '';
      for (const spec of Object.values(CONSUMABLES)) {
        const owned = g.items[spec.key] || 0;
        const can1 = g.cash >= spec.price;
        const can5 = g.cash >= spec.price * 5;
        itemsHtml += `
          <div class="item-card">
            <div class="item-info">
              <div class="item-head">
                <span class="item-name">${spec.name}</span>
                <span class="item-owned">Owned: ${owned}</span>
              </div>
              <div class="item-desc">${spec.desc}</div>
            </div>
            <div class="item-btns">
              <button class="shop-btn small ${can1 ? 'primary' : ''}" data-item="${spec.key}" data-qty="1" ${can1 ? '' : 'disabled'}>
                +1 (${formatMoney(spec.price)})
              </button>
              <button class="shop-btn small" data-item="${spec.key}" data-qty="5" ${can5 ? '' : 'disabled'}>
                +5
              </button>
            </div>
          </div>
        `;
      }

      this.els.modalBody.innerHTML = `
        <div class="shop-status-box">
          <div class="meter-label"><span>Hull Integrity</span><span>${Math.ceil(g.player.hull)} / ${maxHull} HP</span></div>
          <div class="big-meter"><div class="big-meter-fill hull" style="width:${(g.player.hull / maxHull) * 100}%"></div></div>
          <div class="repair-row">
            <button class="shop-btn" data-repair="10" ${missingHp <= 0 || g.cash < REPAIR_PRICE_PER_HP ? 'disabled' : ''}>Repair +10 HP</button>
            <button class="shop-btn primary" data-repair="full" ${missingHp <= 0 || g.cash < REPAIR_PRICE_PER_HP ? 'disabled' : ''}>
              ${missingHp <= 0 ? 'Hull Intact' : `Full Repair (${formatMoney(Math.min(g.cash, fullCost))})`}
            </button>
          </div>
        </div>
        <div class="section-heading">Consumables & Explosives</div>
        <div class="item-list">${itemsHtml}</div>
      `;

      this.els.modalBody.querySelectorAll('[data-repair]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const amt = btn.dataset.repair === 'full' ? 'full' : Number(btn.dataset.repair);
          g.repairHull(amt);
          this.renderShopModal('repair');
        });
      });

      this.els.modalBody.querySelectorAll('[data-item]').forEach((btn) => {
        btn.addEventListener('click', () => {
          g.buyConsumable(btn.dataset.item, Number(btn.dataset.qty));
          this.renderShopModal('repair');
        });
      });
    }
  }

  openCargoModal() {
    if (this.game.gameOver) return;
    this.game.activeModal = 'cargo';
    this.sound.setContinuous(0, 0);
    this.els.modalBackdrop.classList.remove('hidden');

    const g = this.game;
    this.els.modalTitle.textContent = 'Cargo Bay Manifest';
    this.els.modalSubtitle.textContent = `Slots: ${g.cargo.length}/${g.getMaxCargo()}  •  Weight: ${g.getCargoWeightKg()} kg  •  Value: ${formatMoney(g.getCargoValue())}`;

    const counts = new Map();
    for (const id of g.cargo) counts.set(id, (counts.get(id) || 0) + 1);

    let html = '';
    if (counts.size === 0) {
      html = '<div class="empty-note">Cargo bay is empty. Heavy ores slow upward flight; jettison cheap ore here if needed.</div>';
    } else {
      html = '<div class="cargo-list">';
      for (const [id, qty] of counts.entries()) {
        const m = MINERALS[id];
        html += `
          <div class="cargo-row">
            <span class="mineral-dot" style="background:${m.color}"></span>
            <span class="cargo-name">${m.name} <small>(${m.weight}kg)</small></span>
            <span class="cargo-qty">x${qty}</span>
            <span class="cargo-val">${formatMoney(m.value * qty)}</span>
            <button class="jettison-btn" data-jettison="${id}">Drop 1</button>
          </div>
        `;
      }
      html += '</div>';
    }
    this.els.modalBody.innerHTML = html;

    this.els.modalBody.querySelectorAll('[data-jettison]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.jettisonMineral(Number(btn.dataset.jettison));
        this.openCargoModal();
      });
    });
  }

  openSettingsModal() {
    if (this.game.gameOver) return;
    this.game.activeModal = 'settings';
    this.sound.setContinuous(0, 0);
    this.els.modalBackdrop.classList.remove('hidden');

    const s = this.settings;
    const swReady = 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller);
    this.els.modalTitle.textContent = `Pod Console (${APP_VERSION})`;
    this.els.modalSubtitle.textContent = `Max Depth: -${this.game.maxDepthFt.toLocaleString()} ft  •  Sold: ${this.game.mineralsSoldCount} ores  •  ${swReady ? 'Offline Ready' : 'Caching...'}`;

    this.els.modalBody.innerHTML = `
      <div class="settings-list">
        <div class="setting-row">
          <span>Sound Effects</span>
          <button id="set-sound" class="shop-btn small ${s.muted ? '' : 'primary'}">${s.muted ? 'Muted' : 'On'}</button>
        </div>
        <div class="setting-row">
          <span>Touch Controls</span>
          <button id="set-ctrl" class="shop-btn small primary">${s.controlMode === 'stick' ? 'Thumbstick' : '4-Way D-Pad'}</button>
        </div>
        <div class="setting-row">
          <span>Depth Radar Bar</span>
          <button id="set-radar" class="shop-btn small ${s.showRadar ? 'primary' : ''}">${s.showRadar ? 'Visible' : 'Hidden'}</button>
        </div>
      </div>
      <div class="guide-box">
        <strong>Field Manual:</strong>
        <ul>
          <li>Use the bottom-right joystick (or switch to 4-Way D-Pad above) to steer, fly up, and dig.</li>
          <li>Dig <strong>Down, Left, or Right</strong> only once securely planted on solid ground. You <em>cannot drill upward</em> or mid-flight.</li>
          <li>Push <strong>Up</strong> on the stick while falling down shafts to feather your landing and prevent hull fall damage.</li>
          <li><strong>Boulders</strong> require Dynamite or Plastic Explosives. <strong>Lava</strong> starts at -3,100 ft (buy Radiators!). <strong>Gas</strong> lurks past -4,500 ft.</li>
          <li>Keyboard: Arrows/WASD, <code>F</code> Fuel, <code>R</code> Repair, <code>X</code> Dynamite, <code>C</code> C4, <code>Q</code> Quantum, <code>M</code> Surface, <code>I</code> Cargo.</li>
        </ul>
      </div>
      <div class="repair-row">
        <button id="btn-manual-save" class="shop-btn primary">Save Progress</button>
        <button id="btn-reset-run" class="shop-btn danger">Start New Game</button>
      </div>
    `;

    document.getElementById('set-sound').addEventListener('click', () => {
      s.muted = !s.muted;
      this.sound.setMuted(s.muted);
      saveSettings(s);
      this.openSettingsModal();
    });

    document.getElementById('set-ctrl').addEventListener('click', () => {
      s.controlMode = s.controlMode === 'stick' ? 'dpad' : 'stick';
      this.applyControlMode();
      saveSettings(s);
      this.openSettingsModal();
    });

    document.getElementById('set-radar').addEventListener('click', () => {
      s.showRadar = !s.showRadar;
      saveSettings(s);
      this.openSettingsModal();
    });

    document.getElementById('btn-manual-save').addEventListener('click', () => {
      this.game.persistState();
      const btn = document.getElementById('btn-manual-save');
      btn.textContent = 'Saved!';
      setTimeout(() => this.game.closeModal(), 350);
    });

    document.getElementById('btn-reset-run').addEventListener('click', () => {
      this.game.closeModal();
      this.game.startNewGame();
    });
  }
}
