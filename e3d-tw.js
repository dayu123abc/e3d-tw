(function () {
    const A = Scratch.ArgumentType, B = Scratch.BlockType;
    const NEAR = 2, FR = 1000 / 60, TOL = 2, SAME = 5, R = 60, TAU = Math.PI * 2;
    const LX = -0.5, LY = -0.7, LZ = -0.5;
    const n = (v) => ({ type: A.NUMBER, defaultValue: v });
    const c = (v) => ({ type: A.COLOR, defaultValue: v });
    const s = (menu, v) => ({ type: A.STRING, menu, defaultValue: v });
    const cmd = (opcode, text, args) => ({ opcode, blockType: B.COMMAND, text, ...(args && { arguments: args }) });

    function shade(hex, b) {
        if (!hex || hex[0] !== '#' || hex.length !== 7) return hex;
        const rgb = [1, 3, 5].map(i => Math.min(255, Math.floor(parseInt(hex.slice(i, i + 2), 16) * b)));
        return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    }

    class Simple3D {
        constructor(runtime) {
            this.runtime = runtime;
            this.objects = [];
            this.bgColor = '#101018';
            this.camera = { pos: { x: 0, y: 0, z: -1000 }, rot: { x: 0, y: 0, z: 0 }, fov: 500 };
            this._rafId = null;
            this._lm = this._lr = this._mb = this._rb = 0;
        }

        getInfo() {
            return {
                id: 'simple3d', name: '简易3D', color1: '#4a90d9', color2: '#357abd',
                blocks: [
                    cmd('createCanvas', '创建3D画布'),
                    cmd('clearScene', '清除所有物体'),
                    cmd('setBackground', '设置3D背景色 [COLOR]', { COLOR: c('#101018') }),
                    '---',
                    cmd('addCube', '添加立方体 边长 [SIZE] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]', {
                        SIZE: n(200), X: n(0), Y: n(-100), Z: n(0), COLOR: c('#ff8833'), FILLED: s('fillMode', '实体'), LINE: n(1)
                    }),
                    cmd('addSphere', '添加球体 半径 [R] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]', {
                        R: n(150), X: n(0), Y: n(0), Z: n(0), COLOR: c('#33bbff'), FILLED: s('fillMode', '实体'), LINE: n(1)
                    }),
                    cmd('addCylinder', '添加圆柱体 半径 [R] 高 [H] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]', {
                        R: n(100), H: n(300), X: n(0), Y: n(0), Z: n(0), COLOR: c('#ff3333'), FILLED: s('fillMode', '实体'), LINE: n(1)
                    }),
                    cmd('addCone', '添加圆锥体 半径 [R] 高 [H] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]', {
                        R: n(120), H: n(300), X: n(0), Y: n(0), Z: n(0), COLOR: c('#33ff88'), FILLED: s('fillMode', '实体'), LINE: n(1)
                    }),
                    cmd('addPlane', '添加平面 宽 [W] 长 [D] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]', {
                        W: n(20000), D: n(20000), X: n(0), Y: n(-200), Z: n(0), COLOR: c('#666666'), FILLED: s('fillMode', '实体'), LINE: n(1)
                    }),
                    '---',
                    { opcode: 'getObjectCount', blockType: B.REPORTER, text: '物体总数' },
                    { opcode: 'cameraTouching', blockType: B.BOOLEAN, text: '摄像机碰到 [INDEX] ?', arguments: { INDEX: { type: A.STRING, defaultValue: '任意物体' } } },
                    '---',
                    cmd('setCamera', '设置相机 位置 [X] [Y] [Z] 旋转 [RX] [RY] [RZ] 度', {
                        X: n(0), Y: n(0), Z: n(-1000), RX: n(0), RY: n(0), RZ: n(0)
                    }),
                    cmd('rotateCamera', '旋转相机 [RX] [RY] [RZ] 度', { RX: n(0), RY: n(1), RZ: n(0) }),
                    cmd('moveCamera', '相机 [MODE] 移动 X:[X] Y:[Y] Z:[Z] 速度 [SPEED]', {
                        MODE: s('moveMode', '相对坐标'), X: n(0), Y: n(0), Z: n(10), SPEED: n(0.5)
                    }),
                    cmd('lookAt', '相机看向 X:[X] Y:[Y] Z:[Z]', { X: n(0), Y: n(0), Z: n(0) }),
                    '---',
                    cmd('startAutoRender', '开始自动渲染'),
                    cmd('stopAutoRender', '停止自动渲染')
                ],
                menus: {
                    fillMode: { acceptReporters: false, items: ['线框', '实体'] },
                    moveMode: { acceptReporters: false, items: ['绝对坐标', '相对坐标'] }
                }
            };
        }

        _n(v) { const x = Number(v); return isNaN(x) ? 0 : x; }
        _ang(a) { return a - TAU * Math.round(a / TAU); }

        createCanvas() {
            if (this.canvas && document.body.contains(this.canvas)) return;
            this.stopAutoRender();
            this._lm = this._lr = this._mb = this._rb = 0;
            const canvas = document.createElement('canvas');
            canvas.width = 480; canvas.height = 360;
            canvas.style.pointerEvents = 'none';
            let stage = null;
            try {
                const vm = Scratch.vm || (Scratch.runtime && Scratch.runtime.vm);
                if (vm?.runtime?.renderer) stage = vm.runtime.renderer.canvas;
            } catch (e) {}
            if (stage?.parentElement) {
                const p = stage.parentElement;
                if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
                Object.assign(canvas.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', zIndex: 10 });
                p.appendChild(canvas);
            } else {
                Object.assign(canvas.style, { position: 'fixed', left: '10px', top: '10px', zIndex: 99999, border: '2px dashed #4a90d9' });
                document.body.appendChild(canvas);
            }
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this._resize(true);
        }

        _resize(force) {
            if (!this.canvas) return;
            const r = this.canvas.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) return;
            const dpr = devicePixelRatio || 1;
            const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
            if (force || w !== this.canvas.width || h !== this.canvas.height) {
                this.canvas.width = w; this.canvas.height = h;
            }
        }

        clearScene() { this.objects = []; }
        setBackground(a) { this.bgColor = a.COLOR || '#101018'; }
        getObjectCount() { return this.objects.length; }

        _push(v, f, a, defCol, col) {
            const es = new Set();
            for (const face of f) {
                for (let i = 0, l = face.length; i < l; i++) {
                    const x = face[i], y = face[(i + 1) % l];
                    es.add(x < y ? `${x}-${y}` : `${y}-${x}`);
                }
            }
            this.objects.push({
                vertices: v, faces: f,
                edges: [...es].map(k => k.split('-').map(Number)),
                color: a.COLOR || defCol,
                filled: String(a.FILLED) === '实体',
                lineWidth: Math.max(0.5, this._n(a.LINE) || 1),
                collision: col
            });
        }

        addCube(a) {
            const h = this._n(a.SIZE) / 2, cx = this._n(a.X), cy = this._n(a.Y), cz = this._n(a.Z);
            const v = [];
            for (const sy of [-h, h]) for (const sx of [-h, h]) for (const sz of [-h, h]) v.push([cx + sx, cy + sy, cz + sz]);
            const f = [[0, 2, 3, 1], [4, 5, 7, 6], [4, 6, 2, 0], [5, 1, 3, 7], [0, 1, 5, 4], [3, 2, 6, 7]];
            this._push(v, f, a, '#ff8833', { t: 'cube', cx, cy, cz, hx: h, hy: h, hz: h });
        }

        addSphere(a) {
            const r = this._n(a.R), cx = this._n(a.X), cy = this._n(a.Y), cz = this._n(a.Z);
            const segs = 12, rings = 8, v = [], f = [];
            for (let i = 0; i <= rings; i++) {
                const phi = i * Math.PI / rings, sp = Math.sin(phi), cp = Math.cos(phi);
                for (let j = 0; j <= segs; j++) {
                    const th = j * TAU / segs;
                    v.push([cx + r * sp * Math.cos(th), cy + r * cp, cz + r * sp * Math.sin(th)]);
                }
            }
            for (let i = 0; i < rings; i++) {
                for (let j = 0; j < segs; j++) {
                    const p = i * (segs + 1) + j;
                    f.push([p, p + 1, p + segs + 2, p + segs + 1]);
                }
            }
            this._push(v, f, a, '#33bbff', { t: 'sphere', cx, cy, cz, r });
        }

        addCylinder(a) {
            const r = this._n(a.R), h = this._n(a.H), cx = this._n(a.X), cy = this._n(a.Y), cz = this._n(a.Z);
            const segs = 16, v = [[cx, cy - h / 2, cz], [cx, cy + h / 2, cz]], bot = [], top = [], f = [];
            for (let i = 0; i < segs; i++) {
                const th = i * TAU / segs, x = Math.cos(th) * r, z = Math.sin(th) * r;
                bot.push(v.length); v.push([cx + x, cy - h / 2, cz + z]);
                top.push(v.length); v.push([cx + x, cy + h / 2, cz + z]);
            }
            for (let i = 0; i < segs; i++) {
                const nxt = (i + 1) % segs;
                f.push([bot[i], top[i], top[nxt], bot[nxt]], [0, bot[nxt], bot[i]], [1, top[i], top[nxt]]);
            }
            this._push(v, f, a, '#ff3333', { t: 'cyl', cx, cy, cz, r, h });
        }

        addCone(a) {
            const r = this._n(a.R), h = this._n(a.H), cx = this._n(a.X), cy = this._n(a.Y), cz = this._n(a.Z);
            const segs = 16, v = [[cx, cy - h / 2, cz], [cx, cy + h / 2, cz]], bot = [], f = [];
            for (let i = 0; i < segs; i++) {
                const th = i * TAU / segs, x = Math.cos(th) * r, z = Math.sin(th) * r;
                bot.push(v.length); v.push([cx + x, cy - h / 2, cz + z]);
            }
            for (let i = 0; i < segs; i++) {
                const nxt = (i + 1) % segs;
                f.push([bot[i], 1, bot[nxt]], [0, bot[nxt], bot[i]]);
            }
            this._push(v, f, a, '#33ff88', { t: 'cone', cx, cy, cz, r, h });
        }

        addPlane(a) {
            const hw = this._n(a.W) / 2, hd = this._n(a.D) / 2, cx = this._n(a.X), cy = this._n(a.Y), cz = this._n(a.Z);
            const v = [[cx - hw, cy, cz - hd], [cx - hw, cy, cz + hd], [cx + hw, cy, cz + hd], [cx + hw, cy, cz - hd]];
            this._push(v, [[0, 1, 2, 3]], a, '#666666', { t: 'plane', cx, cy, cz, hw, hd });
        }

        _hit(o) {
            const p = this.camera.pos, k = o.collision;
            if (!k) return false;
            const inBox = (x, y, z, hx, hy, hz) => Math.abs(x) <= hx + R && Math.abs(y) <= hy + R && Math.abs(z) <= hz + R;
            if (k.t === 'cube') return inBox(p.x - k.cx, p.y - k.cy, p.z - k.cz, k.hx, k.hy, k.hz);
            if (k.t === 'sphere') { const dx = p.x - k.cx, dy = p.y - k.cy, dz = p.z - k.cz; return dx * dx + dy * dy + dz * dz <= (k.r + R) ** 2; }
            if (k.t === 'cyl') return Math.abs(p.y - k.cy) <= k.h / 2 + R && (p.x - k.cx) ** 2 + (p.z - k.cz) ** 2 <= (k.r + R) ** 2;
            if (k.t === 'cone') {
                if (Math.abs(p.y - k.cy) > k.h / 2 + R) return false;
                const cr = k.r * (1 - (p.y - (k.cy - k.h / 2)) / k.h);
                return cr > 0 && (p.x - k.cx) ** 2 + (p.z - k.cz) ** 2 <= (cr + R) ** 2;
            }
            if (k.t === 'plane') return Math.abs(p.y - k.cy) <= R && Math.abs(p.x - k.cx) <= k.hw && Math.abs(p.z - k.cz) <= k.hd;
            return false;
        }

        cameraTouching(a) {
            const idx = String(a.INDEX).trim();
            if (idx === '任意物体') return this.objects.some(o => this._hit(o));
            const n = parseInt(idx);
            return !isNaN(n) && n >= 1 && n <= this.objects.length && this._hit(this.objects[n - 1]);
        }

        setCamera(a) {
            const d = Math.PI / 180;
            this.camera.pos = { x: this._n(a.X), y: this._n(a.Y), z: this._n(a.Z) };
            this.camera.rot = { x: this._n(a.RX) * d, y: this._n(a.RY) * d, z: this._n(a.RZ) * d };
        }

        _step(tk, bk) {
            const now = performance.now(), dt = now - this[tk];
            if (dt >= FR - TOL) { this[tk] = now; this[bk] = 0; return true; }
            if (dt < SAME && this[bk] < 1) { this[bk]++; return true; }
            return false;
        }

        rotateCamera(a) {
            if (!this._step('_lr', '_rb')) return;
            const d = Math.PI / 180, r = this.camera.rot;
            r.x = this._ang(r.x + this._n(a.RX) * d);
            r.y = this._ang(r.y + this._n(a.RY) * d);
            r.z = this._ang(r.z + this._n(a.RZ) * d);
        }

        moveCamera(a) {
            if (!this._step('_lm', '_mb')) return;

            const speed = this._n(a.SPEED);
            const dx = this._n(a.X) * speed;
            const dy = this._n(a.Y) * speed;
            const dz = this._n(a.Z) * speed;
            const p = this.camera.pos;

            if (a.MODE === '相对坐标') {
                const yaw = this.camera.rot.y, pitch = this.camera.rot.x;
                const cp = Math.cos(pitch), sinP = Math.sin(pitch);
                const cy = Math.cos(yaw), sy = Math.sin(yaw);

                const fx = sy * cp, fy = -sinP, fz = cy * cp;
                const rx = cy, rz = -sy;
                const ux = sinP * sy, uy = cp, uz = sinP * cy;

                p.x += dx * rx + dy * ux + dz * fx;
                p.y += dy * uy + dz * fy;
                p.z += dx * rz + dy * uz + dz * fz;
            } else {
                p.x += dx;
                p.y += dy;
                p.z += dz;
            }
        }

        lookAt(a) {
            const dx = this._n(a.X) - this.camera.pos.x, dy = this._n(a.Y) - this.camera.pos.y, dz = this._n(a.Z) - this.camera.pos.z;
            if (!dx && !dy && !dz) return;
            this.camera.rot = { x: Math.atan2(-dy, Math.hypot(dx, dz)), y: Math.atan2(dx, dz), z: 0 };
        }

        _w2c(x, y, z, c) {
            let px = x - c.px, py = y - c.py, pz = z - c.pz, t;
            t = px * c.cz - py * c.sz; py = px * c.sz + py * c.cz; px = t;
            t = px * c.cy + pz * c.sy; pz = -px * c.sy + pz * c.cy; px = t;
            t = py * c.cx - pz * c.sx; pz = py * c.sx + pz * c.cx; py = t;
            return { x: px, y: py, z: pz };
        }

        render() {
            if (!this.ctx || !this.canvas) return;
            this._resize(false);
            const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height, hw = W / 2, hh = H / 2;
            ctx.fillStyle = this.bgColor; ctx.fillRect(0, 0, W, H);

            const cam = this.camera, fov = cam.fov;
            const c = {
                px: cam.pos.x, py: cam.pos.y, pz: cam.pos.z,
                cz: Math.cos(-cam.rot.z), sz: Math.sin(-cam.rot.z),
                cy: Math.cos(-cam.rot.y), sy: Math.sin(-cam.rot.y),
                cx: Math.cos(-cam.rot.x), sx: Math.sin(-cam.rot.x)
            };
            for (const o of this.objects) o._cv = o.vertices.map(v => this._w2c(v[0], v[1], v[2], c));

            for (const o of this.objects) {
                if (o.filled) continue;
                ctx.strokeStyle = o.color; ctx.lineWidth = o.lineWidth; ctx.beginPath();
                for (const e of o.edges) {
                    let p1 = o._cv[e[0]], p2 = o._cv[e[1]];
                    if (!p1 || !p2 || (p1.z < NEAR && p2.z < NEAR)) continue;
                    if (p1.z < NEAR || p2.z < NEAR) {
                        const dz = p1.z < NEAR ? p2.z - p1.z : p1.z - p2.z;
                        if (Math.abs(dz) < 1e-6) continue;
                        const t = (p1.z < NEAR ? NEAR - p1.z : NEAR - p2.z) / dz;
                        const np = { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y), z: NEAR };
                        if (p1.z < NEAR) p1 = np; else p2 = np;
                    }
                    ctx.moveTo(hw + fov * p1.x / p1.z, hh - fov * p1.y / p1.z);
                    ctx.lineTo(hw + fov * p2.x / p2.z, hh - fov * p2.y / p2.z);
                }
                ctx.stroke();
            }

            const list = [];
            for (const o of this.objects) {
                if (!o.filled) continue;
                for (const face of o.faces) {
                    const cvs = face.map(i => o._cv[i]);
                    if (cvs.every(v => v.z < NEAR)) continue;
                    const mx = cvs.reduce((s, v) => s + v.x, 0) / cvs.length;
                    const my = cvs.reduce((s, v) => s + v.y, 0) / cvs.length;
                    const mz = cvs.reduce((s, v) => s + v.z, 0) / cvs.length;
                    const [v0, v1, v2] = cvs;
                    const ax = v1.x - v0.x, ay = v1.y - v0.y, az = v1.z - v0.z;
                    const bx = v2.x - v0.x, by = v2.y - v0.y, bz = v2.z - v0.z;
                    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
                    if (nx * mx + ny * my + nz * mz >= 0) continue;

                    const clipped = [];
                    for (let i = 0; i < cvs.length; i++) {
                        const a = cvs[i], b = cvs[(i + 1) % cvs.length];
                        const ai = a.z >= NEAR, bi = b.z >= NEAR;
                        if (ai) clipped.push(a);
                        if (ai !== bi) {
                            const t = (NEAR - a.z) / (b.z - a.z);
                            clipped.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: NEAR });
                        }
                    }
                    if (clipped.length < 3) continue;

                    const len = Math.hypot(nx, ny, nz);
                    let br = 1;
                    if (len > 1e-9) {
                        const diff = Math.max(0, (nx * LX + ny * LY + nz * LZ) / len);
                        br = Math.max(0.1, 0.4 + diff * 0.6);
                    }
                    const avgZ = clipped.reduce((s, v) => s + v.z, 0) / clipped.length;
                    list.push({ verts: clipped, avgZ, color: o.color, br, lw: o.lineWidth });
                }
            }
            list.sort((a, b) => b.avgZ - a.avgZ);

            for (const item of list) {
                const vs = item.verts;
                ctx.beginPath();
                ctx.moveTo(hw + fov * vs[0].x / vs[0].z, hh - fov * vs[0].y / vs[0].z);
                for (let i = 1; i < vs.length; i++) ctx.lineTo(hw + fov * vs[i].x / vs[i].z, hh - fov * vs[i].y / vs[i].z);
                ctx.closePath();
                const col = shade(item.color, item.br);
                ctx.fillStyle = col; ctx.fill();
                ctx.strokeStyle = col; ctx.lineWidth = item.lw; ctx.stroke();
            }
        }

        startAutoRender() {
            if (this._rafId) cancelAnimationFrame(this._rafId);
            let last = performance.now();
            const loop = (now) => {
                if (now - last >= FR - TOL) { last = now; this.render(); }
                this._rafId = requestAnimationFrame(loop);
            };
            this._rafId = requestAnimationFrame(loop);
        }

        stopAutoRender() {
            if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = null; }
        }
    }

    Scratch.extensions.register(new Simple3D());
})();
