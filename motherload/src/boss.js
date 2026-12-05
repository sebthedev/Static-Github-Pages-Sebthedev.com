import { TILE_SIZE, WORLD_COLS, WORLD_ROWS, HELL_START_ROW } from './constants.js';

export class NatasBoss {
  constructor() {
    this.reset();
  }

  reset() {
    this.active = false;
    this.defeated = false;
    this.phase = 1; // 1 = Corporate Mech, 2 = True Demonic Form
    this.maxHp = 600;
    this.hp = 600;
    this.x = (WORLD_COLS * 0.45) * TILE_SIZE;
    this.y = (WORLD_ROWS - 9) * TILE_SIZE;
    this.vx = 95;
    this.vy = 0;
    this.radius = 34;
    this.fireCooldown = 1.6;
    this.slamCooldown = 5.5;
    this.slamming = false;
    this.hitFlash = 0;
    this.projectiles = [];
    this.time = 0;
  }

  start() {
    this.reset();
    this.active = true;
  }

  enterPhase2() {
    this.phase = 2;
    this.maxHp = 1400;
    this.hp = 1400;
    this.radius = 44;
    this.projectiles = [];
    this.fireCooldown = 1.1;
    this.slamCooldown = 4.0;
    this.hitFlash = 0.5;
  }

  update(dt, player, game) {
    if (!this.active || this.defeated) return;
    this.time += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

    const minX = 2.5 * TILE_SIZE;
    const maxX = (WORLD_COLS - 2.5) * TILE_SIZE;
    const floorY = (WORLD_ROWS - 2.5) * TILE_SIZE;
    const hoverY = (WORLD_ROWS - (this.phase === 1 ? 8.5 : 10)) * TILE_SIZE;

    // Movement AI
    const targetSpeed = this.phase === 1 ? 115 : 165;
    const dxToPlayer = player.x - this.x;

    if (this.slamming) {
      this.vy += 650 * dt;
      this.y += this.vy * dt;
      if (this.y >= floorY - this.radius) {
        this.y = floorY - this.radius;
        this.vy = 0;
        this.slamming = false;
        this.slamCooldown = this.phase === 1 ? 5.2 : 3.6;
        game.addShake(14);
        game.sound.playExplosion(false);
        game.spawnExplosionParticles(this.x, this.y + this.radius * 0.6, '#f97316', 24);
        // Shockwave if player is close on the floor
        const dist = Math.hypot(player.x - this.x, player.y - this.y);
        if (dist < 145) {
          game.damagePlayer(this.phase === 1 ? 18 : 26, 'Mr. Natas Slam!', true);
        }
      }
    } else {
      // Track loosely toward player horizontally with sine hover
      const desiredVx = Math.sign(dxToPlayer || 1) * targetSpeed;
      this.vx += (desiredVx - this.vx) * Math.min(1, dt * 1.8);
      this.x += this.vx * dt;
      if (this.x < minX) {
        this.x = minX;
        this.vx = Math.abs(this.vx);
      } else if (this.x > maxX) {
        this.x = maxX;
        this.vx = -Math.abs(this.vx);
      }

      const targetY = hoverY + Math.sin(this.time * (this.phase === 1 ? 2.1 : 3.2)) * 42;
      this.y += (targetY - this.y) * Math.min(1, dt * 2.5);

      // Periodic swoop/slam near player so player can place explosives at his feet!
      this.slamCooldown -= dt;
      if (this.slamCooldown <= 0 && Math.abs(dxToPlayer) < 220) {
        this.slamming = true;
        this.vy = 140;
      }
    }

    // Contact damage with pod
    const contactDist = Math.hypot(player.x - this.x, player.y - this.y);
    if (contactDist < this.radius + 18 && player.invulnTimer <= 0) {
      game.damagePlayer(this.phase === 1 ? 14 : 22, 'Mr. Natas Attack!', true);
      player.invulnTimer = 0.75;
      // Push pod away slightly
      const pushDir = Math.sign(player.x - this.x) || 1;
      player.vx = pushDir * 190;
      player.vy = -120;
    }

    // Fireball projectiles
    this.fireCooldown -= dt;
    if (this.fireCooldown <= 0) {
      this.fireCooldown = this.phase === 1 ? 1.85 : 1.25;
      const angle = Math.atan2(player.y - this.y, player.x - this.x);
      const speed = this.phase === 1 ? 225 : 275;
      const spreads = this.phase === 1 ? [0] : [-0.26, 0, 0.26];

      for (const offset of spreads) {
        const a = angle + offset;
        this.projectiles.push({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 4.5,
          radius: this.phase === 1 ? 8 : 10,
          dmg: this.phase === 1 ? 12 : 18,
        });
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      // Hit solid walls/floor
      const col = Math.floor(p.x / TILE_SIZE);
      const row = Math.floor(p.y / TILE_SIZE);
      if (p.life <= 0 || row < HELL_START_ROW || game.world.get(col, row) !== 0) {
        game.spawnExplosionParticles(p.x, p.y, '#ef4444', 6);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit player
      if (Math.hypot(p.x - player.x, p.y - player.y) < p.radius + 16) {
        game.damagePlayer(p.dmg, 'Hellfire Blast!', true);
        game.spawnExplosionParticles(p.x, p.y, '#f97316', 10);
        this.projectiles.splice(i, 1);
      }
    }
  }

  takeExplosiveDamage(blastX, blastY, blastRadiusPx, dmg, game) {
    if (!this.active || this.defeated) return false;
    const dist = Math.hypot(this.x - blastX, this.y - blastY);
    if (dist > blastRadiusPx + this.radius + 26) return false;

    // Closer blasts deal full damage (faithful to classic Motherload's tight boss explosive timing)
    const falloff = dist < blastRadiusPx * 0.65 + this.radius ? 1.0 : 0.65;
    const applied = Math.round(dmg * falloff);
    this.hp = Math.max(0, this.hp - applied);
    this.hitFlash = 0.25;
    game.spawnFloatingText(this.x, this.y - this.radius - 12, `-${applied} HP!`, '#fde047');

    if (this.hp <= 0) {
      if (this.phase === 1) {
        this.enterPhase2();
        game.onBossPhase2();
      } else {
        this.defeated = true;
        this.active = false;
        this.projectiles = [];
        game.onBossDefeated();
      }
    }
    return true;
  }
}
