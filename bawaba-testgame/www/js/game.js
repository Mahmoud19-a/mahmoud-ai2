// Star Catch: a small test game for the Bawaba APK player. Stars fall; tap them before they reach the ground.
(function () {
  var audio = null;
  function beep(f, d, type, vol) {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running') audio.resume();
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + d);
      g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) { /* no sound */ }
  }
  var best = +(localStorage.getItem('starcatch.best') || 0);

  function Play() { Phaser.Scene.call(this, { key: 'play' }); }
  Play.prototype = Object.create(Phaser.Scene.prototype);
  Play.prototype.create = function () {
    var w = this.scale.width, h = this.scale.height, self = this;
    this.cameras.main.setBackgroundColor('#0b0820');
    for (var i = 0; i < 70; i++) this.add.circle(Math.random() * w, Math.random() * h, Math.random() * 1.6 + 0.3, 0xffffff, Math.random() * 0.6 + 0.2);
    var g = this.make.graphics({ add: false });
    g.fillStyle(0xffd34d, 1); g.beginPath();
    for (var k = 0; k < 10; k++) { var r = k % 2 ? 13 : 30, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(32 + r * Math.cos(a), 32 + r * Math.sin(a)); }
    g.closePath(); g.fillPath(); g.generateTexture('star', 64, 64); g.destroy();
    this.score = 0; this.lives = 3; this.speed = 140; this.over = false;
    this.txt = this.add.text(18, 16, '', { fontFamily: 'system-ui, sans-serif', fontSize: '22px', color: '#ffffff' });
    this.mid = this.add.text(w / 2, h / 2, 'Tap the stars!', { fontFamily: 'system-ui, sans-serif', fontSize: '30px', color: '#ffd34d', align: 'center' }).setOrigin(0.5);
    this.stars = this.add.group();
    this.timer = this.time.addEvent({ delay: 800, loop: true, callback: function () { self.spawn(); } });
    this.input.on('gameobjectdown', function (p, s) { if (self.over) return; s.destroy(); self.score++; self.speed += 4; beep(660 + Math.random() * 300, 0.12, 'triangle', 0.25); self.hud(); });
    this.input.on('pointerdown', function () { if (self.over && self.time.now > self.overAt + 600) self.scene.restart(); });
    this.hud();
    this.time.delayedCall(1300, function () { self.mid.setText(''); });
  };
  Play.prototype.spawn = function () {
    if (this.over) return;
    var s = this.add.image(40 + Math.random() * (this.scale.width - 80), -30, 'star').setInteractive();
    s.vy = this.speed * (0.8 + Math.random() * 0.5); s.spin = (Math.random() - 0.5) * 4; this.stars.add(s);
  };
  Play.prototype.hud = function () { this.txt.setText('Score ' + this.score + '   Lives ' + this.lives + '   Best ' + best); };
  Play.prototype.update = function (t, dt) {
    var self = this, h = this.scale.height;
    this.stars.getChildren().slice().forEach(function (s) {
      s.y += s.vy * dt / 1000; s.rotation += s.spin * dt / 1000;
      if (s.y > h + 30) { s.destroy(); if (self.over) return; self.lives--; beep(160, 0.3, 'sawtooth', 0.15); self.hud(); if (self.lives <= 0) self.end(); }
    });
  };
  Play.prototype.end = function () {
    this.over = true; this.overAt = this.time.now; this.timer.remove();
    if (this.score > best) { best = this.score; localStorage.setItem('starcatch.best', String(best)); }
    this.hud(); this.mid.setText('Game over\nScore ' + this.score + '\nTap to play again'); beep(220, 0.5, 'square', 0.12);
  };

  function boot() {
    window.__starcatch = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#0b0820',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight }, scene: [Play] });
  }
  // Cordova apps wait for "deviceready" before starting, like most HTML5 games packed as APKs
  if (window.cordova) document.addEventListener('deviceready', boot, false); else boot();
})();
