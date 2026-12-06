import {
  APP_VERSION,
  GAME_MODES,
  ALLOY_RECIPES,
  UPGRADES,
  RIG_MODULES,
  CONSUMABLES,
  FUEL_PRICE_PER_LITER,
  REPAIR_PRICE_PER_HP,
  getUpgradeTierSpec,
  getConsumablePrice,
  formatMoney,
} from './constants.js';
import { hasSavedGame, saveSettings } from './save.js';
import { formatContractProgress } from './contracts.js';

export class GameUI {
  constructor(game, settings, sound) {
    this.game = game;
    this.settings = settings;
    this.sound = sound;
    this.deferredInstallPrompt = null;
    this.selectedMode = settings.preferredMode || GAME_MODES.EVOLVED;

    this.els = {
      cash: document.getElementById('hud-cash'),
      depth: document.getElementById('hud-depth'),
      biomeTag: document.getElementById('hud-biome'),
      score: document.getElementById('hud-score'),
      cargoText: document.getElementById('hud-cargo-text'),
      cargoBtn: document.getElementById('hud-cargo-btn'),
      mapBtn: document.getElementById('hud-map-btn'),
      fuelFill: document.getElementById('bar-fuel-fill'),
      fuelVal: document.getElementById('bar-fuel-val'),
      hullFill: document.getElementById('bar-hull-fill'),
      hullVal: document.getElementById('bar-hull-val'),
      heatRow: document.getElementById('hud-heat-row'),
      heatFill: document.getElementById('bar-heat-fill'),
      heatVal: document.getElementById('bar-heat-val'),
      surgeBanner: document.getElementById('surge-banner'),
      surgeText: document.getElementById('surge-text'),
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
      modeEvolvedBtn: document.getElementById('mode-evolved-btn'),
      modeClassicBtn: document.getElementById('mode-classic-btn'),
      modeDesc: document.getElementById('mode-desc'),
      btnContinue: document.getElementById('btn-continue'),
      btnNewGame: document.getElementById('btn-new-game'),
      btnInstallPwa: document.getElementById('btn-install-pwa'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      gameoverReason: document.getElementById('gameover-reason'),
      gameoverStats: document.getElementById('gameover-stats'),
      btnReloadSave: document.getElementById('btn-reload-save'),
      btnRestartNew: document.getElementById('btn-restart-new'),
      salvageOverlay: document.getElementById('salvage-overlay'),
      salvageReason: document.getElementById('salvage-reason'),
      salvageStats: document.getElementById('salvage-stats'),
      btnSalvageResume: document.getElementById('btn-salvage-resume'),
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
    this.els.modalClose.addEventListener('click', () => this.game.closeModal());
    this.els.modalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.els.modalBackdrop) this.game.closeModal();
    });

    this.els.buildingPromptBtn.addEventListener('click', () => {
      this.sound.unlock();
      if (this.game.nearBuilding) this.game.openBuilding(this.game.nearBuilding.id);
    });

    this.els.fuelAlertBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.game.useConsumable('reserveFuel');
    });

    this.els.cargoBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openCargoModal();
    });

    this.els.mapBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.game.showMiniMap = !this.game.showMiniMap;
      this.els.mapBtn.classList.toggle('active', this.game.showMiniMap);
    });

    this.els.menuBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openSettingsModal();
    });

    this.els.transmissionDismiss.addEventListener('click', () => {
      this.els.transmissionOverlay.classList.add('hidden');
      this.game.paused = false;
    });

    this.els.modeEvolvedBtn.addEventListener('click', () => {
      this.selectedMode = GAME_MODES.EVOLVED;
      this.settings.preferredMode = this.selectedMode;
      saveSettings(this.settings);
      this._refreshTitleScreen();
    });

    this.els.modeClassicBtn.addEventListener('click', () => {
      this.selectedMode = GAME_MODES.CLASSIC;
      this.settings.preferredMode = this.selectedMode;
      saveSettings(this.settings);
      this._refreshTitleScreen();
    });

    this.els.btnContinue.addEventListener('click', () => {
      this.sound.unlock();
      if (this.game.tryLoadSavedGame(this.selectedMode)) {
        this.els.titleScreen.classList.add('hidden');
      } else {
        this.els.titleScreen.classList.add('hidden');
        this.game.startNewGame(this.selectedMode);
      }
    });

    this.els.btnNewGame.addEventListener('click', () => {
      this.sound.unlock();
      this.els.titleScreen.classList.add('hidden');
      this.game.startNewGame(this.selectedMode);
    });

    this.els.btnReloadSave.addEventListener('click', () => {
      this.sound.unlock();
      this.els.gameoverOverlay.classList.add('hidden');
      if (!this.game.tryLoadSavedGame(this.game.mode)) {
        this.game.startNewGame(this.game.mode);
      }
    });

    this.els.btnRestartNew.addEventListener('click', () => {
      this.sound.unlock();
      this.els.gameoverOverlay.classList.add('hidden');
      this.game.startNewGame(this.game.mode);
    });

    this.els.btnSalvageResume.addEventListener('click', () => {
      this.els.salvageOverlay.classList.add('hidden');
      this.game.paused = false;
    });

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
    const isEv = this.selectedMode === GAME_MODES.EVOLVED;
    this.els.modeEvolvedBtn.classList.toggle('active', isEv);
    this.els.modeClassicBtn.classList.toggle('active', !isEv);
    this.els.modeDesc.textContent = isEv
      ? 'Deep Core: Smelt Alloy combos, Updraft highways, 4 Rig Modules, 5 Biomes, Contracts, falling boulders & balanced economy.'
      : 'Classic 2004: Faithful recreation of the original XGen Studios Motherload economy, upgrades, and rules.';

    const hasSave = hasSavedGame(this.selectedMode);
    this.els.btnContinue.classList.toggle('hidden', !hasSave);
    this.els.btnContinue.textContent = isEv ? 'CONTINUE DEEP CORE' : 'CONTINUE CLASSIC 2004';
    this.els.btnNewGame.textContent = isEv ? 'NEW DEEP CORE RUN' : 'NEW CLASSIC RUN';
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
    } else if (type === 'salvage') {
      this.showSalvageRecovery(data);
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
    if (this.els.biomeTag) {
      this.els.biomeTag.textContent = g.isOnSurface()
        ? g.isEvolved() ? 'DEEP CORE' : 'CLASSIC'
        : g.inHell ? 'ABYSSAL HELL' : g.getCurrentBiome().name.toUpperCase();
    }
    this.els.score.textContent = g.score.toLocaleString();
    this.els.cargoText.textContent = `${g.cargo.length}/${g.getMaxCargo()}`;
    this.els.cargoBtn.classList.toggle('full', g.cargo.length >= g.getMaxCargo());

    this.els.fuelFill.style.width = `${fuelPct.toFixed(1)}%`;
    this.els.fuelFill.classList.toggle('low', fuelPct <= 22);
    this.els.fuelVal.textContent = `${g.player.fuel.toFixed(1)}/${maxFuel}L`;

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

    // Dynamic Heat Meter (only shown when heat > 2% in Evolved Mode)
    const showHeat = g.isEvolved() && g.player.heat > 2;
    this.els.heatRow.classList.toggle('hidden', !showHeat);
    if (showHeat) {
      this.els.heatFill.style.width = `${g.player.heat.toFixed(1)}%`;
      this.els.heatFill.classList.toggle('low', g.player.heat >= 75);
      this.els.heatVal.textContent = `${Math.round(g.player.heat)}%`;
    }

    // Unstable Surge Countdown Banner
    if (g.surge && !g.activeModal) {
      this.els.surgeBanner.classList.remove('hidden');
      this.els.surgeText.textContent = `⚡ UNSTABLE VEIN x2.5 — COLLAPSE IN ${Math.max(0, g.surge.timer).toFixed(1)}s`;
    } else {
      this.els.surgeBanner.classList.add('hidden');
    }

    // Contextual Surface Building Button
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

    // Fuel Empty Alert
    if (g.fuelEmptyCountdown > 0 && !g.gameOver) {
      const rem = Math.max(0, 5.0 - g.fuelEmptyCountdown).toFixed(1);
      this.els.fuelAlert.classList.remove('hidden');
      this.els.fuelAlertText.textContent = g.isEvolved()
        ? `FUEL EMPTY! SALVAGE DRONE IN ${rem}s`
        : `FUEL EMPTY! SELF-DESTRUCT IN ${rem}s`;
      this.els.fuelAlertBtn.classList.toggle('hidden', (g.items.reserveFuel || 0) <= 0);
    } else {
      this.els.fuelAlert.classList.add('hidden');
    }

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
      if (spec.evolvedOnly && !this.game.isEvolved()) continue;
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

  showSalvageRecovery(data) {
    this.game.paused = true;
    this.els.salvageReason.textContent = data.reason;
    this.els.salvageStats.innerHTML = `
      <div>Lost Unbanked Cargo: <strong>${data.lostCargoCount} items (${formatMoney(data.lostCargoVal)})</strong></div>
      <div>Recovery Drone Fee (15%): <strong>-${formatMoney(data.salvageFee)}</strong></div>
      <div>Kept Intact: <strong>All Upgrades, Modules & Shaft Updrafts</strong></div>
    `;
    this.els.salvageOverlay.classList.remove('hidden');
  }

  showGameOver(reason) {
    this.els.gameoverReason.textContent = reason;
    this.els.gameoverStats.innerHTML = `
      <div>Max Depth: <strong>-${this.game.maxDepthFt.toLocaleString()} ft</strong></div>
      <div>Final Score: <strong>${this.game.score.toLocaleString()}</strong></div>
      <div>Cash on Hand: <strong>${formatMoney(this.game.cash)}</strong></div>
    `;
    this.els.btnReloadSave.classList.toggle('hidden', !hasSavedGame(this.game.mode));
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

      const grouped = new Map();
      for (const entry of g.cargo) {
        const info = g.getCargoItemInfo(entry);
        const key = `${info.name}|${info.color}`;
        const prev = grouped.get(key) || { name: info.name, color: info.color, qty: 0, val: 0, isAlloy: info.isAlloy || info.isPure };
        prev.qty += 1;
        prev.val += info.value;
        grouped.set(key, prev);
      }
      const totalVal = g.getCargoValue();

      let rowsHtml = '';
      if (grouped.size === 0) {
        rowsHtml = `<div class="empty-note">Your cargo bay is empty. Dig beneath Mars to harvest ores and smelt Alloys!</div>`;
      } else {
        for (const row of grouped.values()) {
          rowsHtml += `
            <div class="cargo-row ${row.isAlloy ? 'alloy-row' : ''}">
              <span class="mineral-dot" style="background:${row.color}"></span>
              <span class="cargo-name">${row.isAlloy ? '⚡ ' : ''}${row.name}</span>
              <span class="cargo-qty">x${row.qty}</span>
              <span class="cargo-val">${formatMoney(row.val)}</span>
            </div>
          `;
        }
      }

      let contractsHtml = '';
      if (g.isEvolved() && g.contracts.length > 0) {
        contractsHtml = `<div class="section-heading">Active Mars Corp Contracts</div><div class="contract-list">`;
        for (const c of g.contracts) {
          contractsHtml += `
            <div class="contract-card">
              <div class="contract-head">
                <span class="contract-title">${c.title}</span>
                <span class="contract-reward">+${formatMoney(c.reward)}</span>
              </div>
              <div class="contract-desc">${c.desc}</div>
              <div class="contract-prog">${formatContractProgress(c)}</div>
            </div>
          `;
        }
        contractsHtml += `</div>`;
      }

      this.els.modalBody.innerHTML = `
        <div class="cargo-list">${rowsHtml}</div>
        <button id="btn-sell-all" class="shop-btn primary full-span" ${totalVal <= 0 ? 'disabled' : ''}>
          ${totalVal > 0 ? `Sell All Cargo for ${formatMoney(totalVal)}` : 'No Cargo to Sell'}
        </button>
        ${contractsHtml}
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

      let html = '';

      // Evolved Mode: 4 Swappable Active Rig Modules
      if (g.isEvolved()) {
        html += `<div class="section-heading" style="margin-top:0">Active Rig Module (1 Active • Swap Free)</div><div class="module-grid">`;
        for (const mod of Object.values(RIG_MODULES)) {
          const unlocked = g.unlockedModules.includes(mod.key);
          const active = g.activeModule === mod.key;
          const canBuy = !unlocked && g.cash >= mod.price;
          html += `
            <div class="module-card ${active ? 'equipped' : ''}" style="border-color:${active ? mod.color : ''}">
              <div class="module-name" style="color:${mod.color}">${mod.name}</div>
              <div class="module-desc">${mod.desc}</div>
              <button class="shop-btn small ${active ? 'accent' : unlocked ? 'primary' : canBuy ? 'primary' : ''}" data-module="${mod.key}" ${unlocked || canBuy ? '' : 'disabled'}>
                ${active ? 'EQUIPPED' : unlocked ? 'EQUIP' : `Unlock ${formatMoney(mod.price)}`}
              </button>
            </div>
          `;
        }
        html += `</div><div class="section-heading">Hardware Upgrades</div>`;
      }

      html += '<div class="upgrade-list">';
      for (const [catKey, spec] of Object.entries(UPGRADES)) {
        const curIdx = g.upgrades[catKey];
        const cur = getUpgradeTierSpec(catKey, curIdx, g.mode);
        const next = getUpgradeTierSpec(catKey, curIdx + 1, g.mode);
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

      // Evolved Mode: Repeatable Endgame Overclock Core Tuning (permanent cash sink!)
      if (g.isEvolved()) {
        const ocCost = g.getOverclockCost();
        const canOc = g.cash >= ocCost;
        html += `
          <div class="section-heading">Core Overclock Tuning (Endgame)</div>
          <div class="upgrade-card" style="border-color:rgba(250,204,21,0.4)">
            <div class="upgrade-info">
              <div class="upgrade-cat">Overclock Mk.${g.overclockLevel} <span class="tier-badge">Repeatable</span></div>
              <div class="upgrade-desc">Permanent +6% Drill Speed, +6 Engine HP & +12 Max Hull per rank (heals hull to full).</div>
            </div>
            <button class="shop-btn ${canOc ? 'accent' : ''}" id="btn-overclock" ${canOc ? '' : 'disabled'}>
              Tune Overclock Mk.${g.overclockLevel + 1} • ${formatMoney(ocCost)}
            </button>
          </div>
        `;
      }

      this.els.modalBody.innerHTML = html;

      const ocBtn = document.getElementById('btn-overclock');
      if (ocBtn) {
        ocBtn.addEventListener('click', () => {
          g.buyOverclock();
          this.renderShopModal('upgrade');
        });
      }

      this.els.modalBody.querySelectorAll('[data-module]').forEach((btn) => {
        btn.addEventListener('click', () => {
          g.buyOrEquipModule(btn.dataset.module);
          this.renderShopModal('upgrade');
        });
      });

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
        if (spec.evolvedOnly && !g.isEvolved()) continue;
        const owned = g.items[spec.key] || 0;
        const price = getConsumablePrice(spec.key, g.mode);
        const can1 = g.cash >= price;
        const can5 = g.cash >= price * 5;
        itemsHtml += `
          <div class="item-card">
            <div class="item-info">
              <div class="item-head">
                <span class="item-name" style="color:${spec.color}">${spec.name}</span>
                <span class="item-owned">Owned: ${owned}</span>
              </div>
              <div class="item-desc">${spec.desc}</div>
            </div>
            <div class="item-btns">
              <button class="shop-btn small ${can1 ? 'primary' : ''}" data-item="${spec.key}" data-qty="1" ${can1 ? '' : 'disabled'}>
                +1 (${formatMoney(price)})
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
        <div class="section-heading">${g.isEvolved() ? 'Shaft Engineering & Supplies' : 'Consumables & Explosives'}</div>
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

    let html = '';
    if (g.cargo.length === 0) {
      html = '<div class="empty-note">Cargo bay is empty. Heavy ores slow upward flight; jettison cheap ore here if needed.</div>';
    } else {
      html = '<div class="cargo-list">';
      g.cargo.forEach((entry, idx) => {
        const info = g.getCargoItemInfo(entry);
        html += `
          <div class="cargo-row ${info.isAlloy || info.isPure ? 'alloy-row' : ''}">
            <span class="mineral-dot" style="background:${info.color}"></span>
            <span class="cargo-name">${info.isAlloy || info.isPure ? '⚡ ' : ''}${info.name} <small>(${info.weight}kg)</small></span>
            <span class="cargo-val">${formatMoney(info.value)}</span>
            <button class="jettison-btn" data-drop-idx="${idx}">Drop</button>
          </div>
        `;
      });
      html += '</div>';
    }

    if (g.isEvolved()) {
      html += `<div class="section-heading">Smelt Alloy Combos (Mine Consecutively)</div><div class="guide-box" style="margin-top:0">`;
      for (const r of ALLOY_RECIPES) {
        html += `<div style="margin-bottom:4px"><strong style="color:${r.color}">${r.name}:</strong> ${r.desc}</div>`;
      }
      html += `<div><strong style="color:#fde047">Pure Vein Streak:</strong> 3 matching ores in a row (+50%, fuses 3->2 slots)</div></div>`;
    }

    this.els.modalBody.innerHTML = html;
    this.els.modalBody.querySelectorAll('[data-drop-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.jettisonCargoIndex(Number(btn.dataset.dropIdx));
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
    const g = this.game;
    const swReady = 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller);
    const modeName = g.isEvolved() ? 'Deep Core' : 'Classic 2004';
    this.els.modalTitle.textContent = `Pod Console (${APP_VERSION} • ${modeName})`;
    this.els.modalSubtitle.textContent = `Max Depth: -${g.maxDepthFt.toLocaleString()} ft  •  Alloys: ${g.alloysSmeltedTotal}  •  ${swReady ? 'Offline Ready' : 'Caching...'}`;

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
          <span>Depth Bar</span>
          <button id="set-radar" class="shop-btn small ${s.showRadar ? 'primary' : ''}">${s.showRadar ? 'Visible' : 'Hidden'}</button>
        </div>
        <div class="setting-row">
          <span>Game Mode (Separate Saves)</span>
          <button id="set-switch-mode" class="shop-btn small accent">Switch to ${g.isEvolved() ? 'Classic 2004' : 'Deep Core'}</button>
        </div>
      </div>
      <div class="guide-box">
        <strong>Field Manual:</strong>
        <ul>
          <li><strong>Smelt Alloys:</strong> Mine Ironium + Bronzium, Silverium + Goldium, etc. back-to-back to fuse 2 slots into 1 higher-value lighter Alloy!</li>
          <li><strong>Updraft Highway:</strong> Install <strong>Updraft Jets</strong> in your main shaft for zero-fuel high-speed climbs back to the surface.</li>
          <li><strong>Active Hazards:</strong> Watch for rumbling falling boulders, rhythmic Magma Vents, cracked green Gas vents, and patrolling Vault Drones.</li>
          <li><strong>Keyboard:</strong> Arrows/WASD, <code>U</code> Updraft, <code>B</code> Piton, <code>F</code> Fuel, <code>R</code> Repair, <code>X</code> Dyn, <code>C</code> C4, <code>M</code> Warp, <code>I</code> Cargo, <code>V</code> Map.</li>
        </ul>
      </div>
      <div class="repair-row">
        <button id="btn-manual-save" class="shop-btn primary">Save Progress</button>
        <button id="btn-reset-run" class="shop-btn danger">Reset ${modeName}</button>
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

    document.getElementById('set-switch-mode').addEventListener('click', () => {
      g.persistState();
      const targetMode = g.isEvolved() ? GAME_MODES.CLASSIC : GAME_MODES.EVOLVED;
      this.selectedMode = targetMode;
      s.preferredMode = targetMode;
      saveSettings(s);
      g.closeModal();
      if (!g.tryLoadSavedGame(targetMode)) {
        g.startNewGame(targetMode);
      }
    });

    document.getElementById('btn-manual-save').addEventListener('click', () => {
      g.persistState();
      const btn = document.getElementById('btn-manual-save');
      btn.textContent = 'Saved!';
      setTimeout(() => g.closeModal(), 350);
    });

    document.getElementById('btn-reset-run').addEventListener('click', () => {
      g.closeModal();
      g.startNewGame(g.mode);
    });
  }
}
