(function() {
    const EXT_ID = 'simple3d';
    const NEAR = 2;
    const FRAME_RATE = 1000 / 60;
    const FRAME_TOLERANCE = 2;
    const SAME_TICK_THRESHOLD = 5;
    const TWO_PI = Math.PI * 2;
    const CAMERA_RADIUS = 60;

    const LX = -0.5, LY = -0.7, LZ = -0.5;
    const AMBIENT = 0.4;
    const DIFFUSE = 0.6;

    function applyLighting(hex, b) {
        if (!hex || hex[0] !== '#' || hex.length !== 7) return hex;
        let r = parseInt(hex.slice(1, 3), 16);
        let g = parseInt(hex.slice(3, 5), 16);
        let b_val = parseInt(hex.slice(5, 7), 16);
        r = Math.min(255, Math.floor(r * b));
        g = Math.min(255, Math.floor(g * b));
        b_val = Math.min(255, Math.floor(b_val * b));
        return `rgb(${r},${g},${b_val})`;
    }

    class Simple3D {
        constructor(runtime) {
            this.runtime = runtime;
            this.canvas = null;
            this.ctx = null;
            this.objects = [];
            this.bgColor = '#101018';
            this.camera = {
                pos: { x: 0, y: 0, z: -1000 },
                rot: { x: 0, y: 0, z: 0 },
                fov: 500
            };
            this._rafId = null;
            this._lastMoveTime = 0;
            this._lastRotateTime = 0;
            this._moveBurst = 0;
            this._rotateBurst = 0;
        }

        getInfo() {
            return {
                id: EXT_ID,
                name: '简易3D',
                color1: '#4a90d9',
                color2: '#357abd',
                blocks: [
                    { opcode: 'createCanvas', blockType: Scratch.BlockType.COMMAND, text: '创建3D画布' },
                    { opcode: 'clearScene', blockType: Scratch.BlockType.COMMAND, text: '清除所有物体' },
                    { opcode: 'setBackground', blockType: Scratch.BlockType.COMMAND, text: '设置3D背景色 [COLOR]', arguments: { COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#101018' } } },
                    '---',
                    {
                        opcode: 'addCube', blockType: Scratch.BlockType.COMMAND,
                        text: '添加立方体 边长 [SIZE] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]',
                        arguments: {
                            SIZE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 200 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: -100 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ff8833' },
                            FILLED: { type: Scratch.ArgumentType.STRING, menu: 'fillMode', defaultValue: '实体' },
                            LINE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 }
                        }
                    },
                    {
                        opcode: 'addSphere', blockType: Scratch.BlockType.COMMAND,
                        text: '添加球体 半径 [R] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]',
                        arguments: {
                            R: { type: Scratch.ArgumentType.NUMBER, defaultValue: 150 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#33bbff' },
                            FILLED: { type: Scratch.ArgumentType.STRING, menu: 'fillMode', defaultValue: '实体' },
                            LINE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 }
                        }
                    },
                    {
                        opcode: 'addCylinder', blockType: Scratch.BlockType.COMMAND,
                        text: '添加圆柱体 半径 [R] 高 [H] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]',
                        arguments: {
                            R: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
                            H: { type: Scratch.ArgumentType.NUMBER, defaultValue: 300 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ff3333' },
                            FILLED: { type: Scratch.ArgumentType.STRING, menu: 'fillMode', defaultValue: '实体' },
                            LINE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 }
                        }
                    },
                    {
                        opcode: 'addCone', blockType: Scratch.BlockType.COMMAND,
                        text: '添加圆锥体 半径 [R] 高 [H] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]',
                        arguments: {
                            R: { type: Scratch.ArgumentType.NUMBER, defaultValue: 120 },
                            H: { type: Scratch.ArgumentType.NUMBER, defaultValue: 300 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#33ff88' },
                            FILLED: { type: Scratch.ArgumentType.STRING, menu: 'fillMode', defaultValue: '实体' },
                            LINE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 }
                        }
                    },
                    {
                        opcode: 'addPlane', blockType: Scratch.BlockType.COMMAND,
                        text: '添加平面 宽 [W] 长 [D] 位置 [X] [Y] [Z] 颜色 [COLOR] [FILLED] 线宽 [LINE]',
                        arguments: {
                            W: { type: Scratch.ArgumentType.NUMBER, defaultValue: 5000 },
                            D: { type: Scratch.ArgumentType.NUMBER, defaultValue: 5000 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: -200 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#666666' },
                            FILLED: { type: Scratch.ArgumentType.STRING, menu: 'fillMode', defaultValue: '实体' },
                            LINE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 }
                        }
                    },
                    '---',
                    { opcode: 'getObjectCount', blockType: Scratch.BlockType.REPORTER, text: '物体总数' },
                    {
                        opcode: 'cameraTouching', blockType: Scratch.BlockType.BOOLEAN,
                        text: '摄像机碰到 [INDEX] ?',
                        arguments: { INDEX: { type: Scratch.ArgumentType.STRING, defaultValue: '任意物体' } }
                    },
                    '---',
                    {
                        opcode: 'setCamera', blockType: Scratch.BlockType.COMMAND,
                        text: '设置相机 位置 [X] [Y] [Z] 旋转 [RX] [RY] [RZ] 度',
                        arguments: {
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: -1000 },
                            RX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            RY: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            RZ: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
                        }
                    },
                    {
                        opcode: 'rotateCamera', blockType: Scratch.BlockType.COMMAND,
                        text: '旋转相机 [RX] [RY] [RZ] 度',
                        arguments: {
                            RX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            RY: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
                            RZ: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
                        }
                    },
                    {
                        opcode: 'moveCamera', blockType: Scratch.BlockType.COMMAND,
                        text: '相机 [MODE] 移动 X:[X] Y:[Y] Z:[Z] 速度 [SPEED]',
                        arguments: {
                            MODE: { type: Scratch.ArgumentType.STRING, menu: 'moveMode', defaultValue: '相对坐标' },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 10 },
                            SPEED: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0.5 }
                        }
                    },
                    {
                        opcode: 'lookAt', blockType: Scratch.BlockType.COMMAND,
                        text: '相机看向 X:[X] Y:[Y] Z:[Z]',
                        arguments: {
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
                        }
                    },
                    '---',
                    { opcode: 'startAutoRender', blockType: Scratch.BlockType.COMMAND, text: '开始自动渲染' },
                    { opcode: 'stopAutoRender', blockType: Scratch.BlockType.COMMAND, text: '停止自动渲染' }
                ],
                menus: {
                    fillMode: { acceptReporters: false, items: ['线框', '实体'] },
                    moveMode: { acceptReporters: false, items: ['绝对坐标', '相对坐标'] }
                }
            };
        }

        _num(v) { const n = Number(v); return isNaN(n) ? 0 : n; }
        _normAngle(a) { return a - TWO_PI * Math.round(a / TWO_PI); }

        createCanvas() {
            if (this.canvas && document.body.contains(this.canvas)) return;
            this.stopAutoRender();
            this._lastMoveTime = 0;
            this._lastRotateTime = 0;
            this._moveBurst = 0;
            this._rotateBurst = 0;

            const canvas = document.createElement('canvas');
            canvas.width = 480; canvas.height = 360;
            canvas.style.pointerEvents = 'none';

            let stageCanvas = null;
            try {
                const vm = Scratch.vm || (Scratch.runtime && Scratch.runtime.vm);
                if (vm && vm.runtime && vm.runtime.renderer) stageCanvas = vm.runtime.renderer.canvas;
            } catch (e) {}

            if (stageCanvas && stageCanvas.parentElement) {
                const parent = stageCanvas.parentElement;
                if (window.getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
                canvas.style.position = 'absolute';
                canvas.style.left = '0'; canvas.style.top = '0';
                canvas.style.width = '100%'; canvas.style.height = '100%';
                canvas.style.zIndex = '10';
                parent.appendChild(canvas);
            } else {
                canvas.style.position = 'fixed'; canvas.style.left = '10px'; canvas.style.top = '10px';
                canvas.style.zIndex = '99999'; canvas.style.border = '2px dashed #4a90d9';
                document.body.appendChild(canvas);
            }
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this._checkResize(true);
        }

        _checkResize(force) {
            if (!this.canvas) return;
            const rect = this.canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const dpr = window.devicePixelRatio || 1;
            const w = Math.max(1, Math.round(rect.width * dpr));
            const h = Math.max(1, Math.round(rect.height * dpr));
            if (force || w !== this.canvas.width || h !== this.canvas.height) {
                this.canvas.width = w;
                this.canvas.height = h;
            }
        }

        clearScene() { this.objects = []; }
        setBackground(args) { this.bgColor = args.COLOR || '#101018'; }
        getObjectCount() { return this.objects.length; }

        _addObject(verts, faces, color, filled, lineWidth, collision) {
            const edgeSet = new Set();
            for (const face of faces) {
                for (let i = 0; i < face.length; i++) {
                    const a = face[i];
                    const b = face[(i + 1) % face.length];
                    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
                    edgeSet.add(key);
                }
            }
            const edges = Array.from(edgeSet).map(k => k.split('-').map(Number));
            this.objects.push({ vertices: verts, faces, edges, color, filled, lineWidth, collision });
        }

        addCube(args) {
            const size = this._num(args.SIZE);
            const cx = this._num(args.X), cy = this._num(args.Y), cz = this._num(args.Z);
            const h = size / 2;
            const filled = String(args.FILLED) === '实体';
            const line = Math.max(0.5, this._num(args.LINE) || 1);

            const v = [
                [cx-h, cy-h, cz-h], [cx+h, cy-h, cz-h], [cx+h, cy+h, cz-h], [cx-h, cy+h, cz-h],
                [cx-h, cy-h, cz+h], [cx+h, cy-h, cz+h], [cx+h, cy+h, cz+h], [cx-h, cy+h, cz+h]
            ];
            const f = [[0,3,2,1], [4,5,6,7], [4,7,3,0], [5,1,2,6], [0,1,5,4], [3,7,6,2]];
            this._addObject(v, f, args.COLOR || '#ff8833', filled, line, { type: 'cube', cx, cy, cz, hx: h, hy: h, hz: h });
        }

        addSphere(args) {
            const r = this._num(args.R);
            const cx = this._num(args.X), cy = this._num(args.Y), cz = this._num(args.Z);
            const filled = String(args.FILLED) === '实体';
            const line = Math.max(0.5, this._num(args.LINE) || 1);
            const segs = 12, rings = 8;

            const v = [];
            for (let i = 0; i <= rings; i++) {
                const phi = i * Math.PI / rings;
                const sinPhi = Math.sin(phi), cosPhi = Math.cos(phi);
                for (let j = 0; j <= segs; j++) {
                    const theta = j * TWO_PI / segs;
                    const sinTheta = Math.sin(theta), cosTheta = Math.cos(theta);
                    v.push([cx + r * sinPhi * cosTheta, cy + r * cosPhi, cz + r * sinPhi * sinTheta]);
                }
            }
            const f = [];
            for (let i = 0; i < rings; i++) {
                for (let j = 0; j < segs; j++) {
                    const p1 = i * (segs + 1) + j;
                    const p2 = p1 + 1;
                    const p3 = p1 + segs + 1;
                    const p4 = p3 + 1;
                    f.push([p1, p2, p4, p3]);
                }
            }
            this._addObject(v, f, args.COLOR || '#33bbff', filled, line, { type: 'sphere', cx, cy, cz, r });
        }

        addCylinder(args) {
            const r = this._num(args.R);
            const h = this._num(args.H);
            const cx = this._num(args.X), cy = this._num(args.Y), cz = this._num(args.Z);
            const filled = String(args.FILLED) === '实体';
            const line = Math.max(0.5, this._num(args.LINE) || 1);
            const segs = 16;

            const v = [[cx, cy - h/2, cz], [cx, cy + h/2, cz]];
            const bot = [], top = [];
            for (let i = 0; i < segs; i++) {
                const theta = i * TWO_PI / segs;
                const x = Math.cos(theta) * r;
                const z = Math.sin(theta) * r;
                bot.push(v.length); v.push([cx + x, cy - h/2, cz + z]);
                top.push(v.length); v.push([cx + x, cy + h/2, cz + z]);
            }
            const f = [];
            for (let i = 0; i < segs; i++) {
                const next = (i + 1) % segs;
                f.push([bot[i], top[i], top[next], bot[next]]);
                f.push([0, bot[next], bot[i]]);
                f.push([1, top[i], top[next]]);
            }
            this._addObject(v, f, args.COLOR || '#ff3333', filled, line, { type: 'cylinder', cx, cy, cz, r, h });
        }

        addCone(args) {
            const r = this._num(args.R);
            const h = this._num(args.H);
            const cx = this._num(args.X), cy = this._num(args.Y), cz = this._num(args.Z);
            const filled = String(args.FILLED) === '实体';
            const line = Math.max(0.5, this._num(args.LINE) || 1);
            const segs = 16;

            const v = [[cx, cy - h/2, cz]];
            const top = v.length; v.push([cx, cy + h/2, cz]);
            const bot = [];
            for (let i = 0; i < segs; i++) {
                const theta = i * TWO_PI / segs;
                const x = Math.cos(theta) * r;
                const z = Math.sin(theta) * r;
                bot.push(v.length); v.push([cx + x, cy - h/2, cz + z]);
            }
            const f = [];
            for (let i = 0; i < segs; i++) {
                const next = (i + 1) % segs;
                f.push([bot[i], top, bot[next]]);
                f.push([0, bot[next], bot[i]]);
            }
            this._addObject(v, f, args.COLOR || '#33ff88', filled, line, { type: 'cone', cx, cy, cz, r, h });
        }

        addPlane(args) {
            const w = this._num(args.W), d = this._num(args.D);
            const cx = this._num(args.X), cy = this._num(args.Y), cz = this._num(args.Z);
            const filled = String(args.FILLED) === '实体';
            const line = Math.max(0.5, this._num(args.LINE) || 1);

            const hw = w/2, hd = d/2;
            const v = [[cx-hw, cy, cz-hd], [cx-hw, cy, cz+hd], [cx+hw, cy, cz+hd], [cx+hw, cy, cz-hd]];
            const f = [[0,1,2,3]];
            this._addObject(v, f, args.COLOR || '#666666', filled, line, { type: 'plane', cx, cy, cz, hw, hd });
        }

        _checkCollide(obj) {
            const cp = this.camera.pos;
            const col = obj.collision;
            if (!col) return false;

            if (col.type === 'cube') {
                return cp.x >= col.cx - col.hx - CAMERA_RADIUS && cp.x <= col.cx + col.hx + CAMERA_RADIUS &&
                       cp.y >= col.cy - col.hy - CAMERA_RADIUS && cp.y <= col.cy + col.hy + CAMERA_RADIUS &&
                       cp.z >= col.cz - col.hz - CAMERA_RADIUS && cp.z <= col.cz + col.hz + CAMERA_RADIUS;
            }
            else if (col.type === 'sphere') {
                const dx = cp.x - col.cx, dy = cp.y - col.cy, dz = cp.z - col.cz;
                return (dx*dx + dy*dy + dz*dz) <= (col.r + CAMERA_RADIUS) * (col.r + CAMERA_RADIUS);
            }
            else if (col.type === 'cylinder') {
                if (cp.y < col.cy - col.h/2 - CAMERA_RADIUS || cp.y > col.cy + col.h/2 + CAMERA_RADIUS) return false;
                const dx = cp.x - col.cx, dz = cp.z - col.cz;
                return (dx*dx + dz*dz) <= (col.r + CAMERA_RADIUS) * (col.r + CAMERA_RADIUS);
            }
            else if (col.type === 'cone') {
                if (cp.y < col.cy - col.h/2 - CAMERA_RADIUS || cp.y > col.cy + col.h/2 + CAMERA_RADIUS) return false;
                const distFromBot = cp.y - (col.cy - col.h/2);
                const currentR = col.r * (1 - distFromBot / col.h);
                if (currentR <= 0) return false;
                const dx = cp.x - col.cx, dz = cp.z - col.cz;
                return (dx*dx + dz*dz) <= (currentR + CAMERA_RADIUS) * (currentR + CAMERA_RADIUS);
            }
            else if (col.type === 'plane') {
                return Math.abs(cp.y - col.cy) <= CAMERA_RADIUS &&
                       cp.x >= col.cx - col.hw && cp.x <= col.cx + col.hw &&
                       cp.z >= col.cz - col.hd && cp.z <= col.cz + col.hd;
            }
            return false;
        }

        cameraTouching(args) {
            const idx = String(args.INDEX).trim();
            if (idx === '任意物体') {
                for (const obj of this.objects) {
                    if (this._checkCollide(obj)) return true;
                }
                return false;
            } else {
                const n = parseInt(idx);
                if (isNaN(n) || n < 1 || n > this.objects.length) return false;
                return this._checkCollide(this.objects[n - 1]);
            }
        }

        setCamera(args) {
            this.camera.pos.x = this._num(args.X); this.camera.pos.y = this._num(args.Y); this.camera.pos.z = this._num(args.Z);
            this.camera.rot.x = this._num(args.RX) * Math.PI / 180; this.camera.rot.y = this._num(args.RY) * Math.PI / 180; this.camera.rot.z = this._num(args.RZ) * Math.PI / 180;
        }

        _canStep(lastTimeKey, burstKey) {
            const now = performance.now();
            const elapsed = now - this[lastTimeKey];
            if (elapsed >= FRAME_RATE - FRAME_TOLERANCE) {
                this[lastTimeKey] = now;
                this[burstKey] = 0;
                return true;
            }
            if (elapsed < SAME_TICK_THRESHOLD && this[burstKey] < 1) {
                this[burstKey]++;
                return true;
            }
            return false;
        }

        rotateCamera(args) {
            if (!this._canStep('_lastRotateTime', '_rotateBurst')) return;
            this.camera.rot.x = this._normAngle(this.camera.rot.x + this._num(args.RX) * Math.PI / 180);
            this.camera.rot.y = this._normAngle(this.camera.rot.y + this._num(args.RY) * Math.PI / 180);
            this.camera.rot.z = this._normAngle(this.camera.rot.z + this._num(args.RZ) * Math.PI / 180);
        }

        moveCamera(args) {
            if (!this._canStep('_lastMoveTime', '_moveBurst')) return;

            const speed = this._num(args.SPEED);
            const dx = this._num(args.X) * speed;
            const dy = this._num(args.Y) * speed;
            const dz = this._num(args.Z) * speed;

            if (args.MODE === '相对坐标') {
                const yaw = this.camera.rot.y, pitch = this.camera.rot.x;
                const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
                const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

                const fx = sinY * cosP, fy = -sinP, fz = cosY * cosP;
                const rx = cosY, ry = 0, rz = -sinY;
                const ux = sinP * sinY, uy = cosP, uz = sinP * cosY;

                this.camera.pos.x += dx * rx + dy * ux + dz * fx;
                this.camera.pos.y += dx * ry + dy * uy + dz * fy;
                this.camera.pos.z += dx * rz + dy * uz + dz * fz;
            } else {
                this.camera.pos.x += dx;
                this.camera.pos.y += dy;
                this.camera.pos.z += dz;
            }
        }

        lookAt(args) {
            const dx = this._num(args.X) - this.camera.pos.x;
            const dy = this._num(args.Y) - this.camera.pos.y;
            const dz = this._num(args.Z) - this.camera.pos.z;
            if (dx === 0 && dy === 0 && dz === 0) return;
            const horiz = Math.sqrt(dx * dx + dz * dz);
            this.camera.rot.y = Math.atan2(dx, dz);
            this.camera.rot.x = Math.atan2(-dy, horiz);
            this.camera.rot.z = 0;
        }

        _worldToCamera(x, y, z, c) {
            let px = x - c.px, py = y - c.py, pz = z - c.pz;
            let nx = px * c.cz - py * c.sz; let ny = px * c.sz + py * c.cz; px = nx; py = ny;
            nx = px * c.cy + pz * c.sy; let nz1 = -px * c.sy + pz * c.cy; px = nx; pz = nz1;
            ny = py * c.cx - pz * c.sx; let nz2 = py * c.sx + pz * c.cx; py = ny; pz = nz2;
            return { x: px, y: py, z: pz };
        }

        render() {
            if (!this.ctx || !this.canvas) return;
            this._checkResize(false);

            const ctx = this.ctx;
            const W = this.canvas.width, H = this.canvas.height;
            const halfW = W / 2, halfH = H / 2;

            ctx.fillStyle = this.bgColor; ctx.fillRect(0, 0, W, H);

            const cam = this.camera;
            const rz = -cam.rot.z, cz = Math.cos(rz), sz = Math.sin(rz);
            const ry = -cam.rot.y, cy = Math.cos(ry), sy = Math.sin(ry);
            const rx = -cam.rot.x, cx = Math.cos(rx), sx = Math.sin(rx);
            const c = { px: cam.pos.x, py: cam.pos.y, pz: cam.pos.z, cz, sz, cy, sy, cx, sx };
            const fov = cam.fov;

            for (const obj of this.objects) {
                obj._camVerts = obj.vertices.map(v => this._worldToCamera(v[0], v[1], v[2], c));
            }

            for (const obj of this.objects) {
                if (obj.filled) continue;
                const cvs = obj._camVerts;
                ctx.strokeStyle = obj.color;
                ctx.lineWidth = obj.lineWidth;
                ctx.beginPath();
                for (const e of obj.edges) {
                    const ca = cvs[e[0]], cb = cvs[e[1]];
                    if (!ca || !cb || (ca.z < NEAR && cb.z < NEAR)) continue;
                    let p1 = ca, p2 = cb;
                    if (p1.z < NEAR || p2.z < NEAR) {
                        const dz = p1.z < NEAR ? p2.z - p1.z : p1.z - p2.z;
                        if (Math.abs(dz) < 1e-6) continue;
                        const t = p1.z < NEAR ? (NEAR - p1.z) / dz : (NEAR - p2.z) / dz;
                        if (p1.z < NEAR) p1 = { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y), z: NEAR };
                        else p2 = { x: p2.x + t * (p1.x - p2.x), y: p2.y + t * (p1.y - p2.y), z: NEAR };
                    }
                    ctx.moveTo(halfW + fov * p1.x / p1.z, halfH - fov * p1.y / p1.z);
                    ctx.lineTo(halfW + fov * p2.x / p2.z, halfH - fov * p2.y / p2.z);
                }
                ctx.stroke();
            }

            const faceList = [];
            for (const obj of this.objects) {
                if (!obj.filled) continue;
                const cvs = obj._camVerts;
                for (const face of obj.faces) {
                    let allBehind = true;
                    let mx = 0, my = 0, mz = 0;
                    for (let k = 0; k < face.length; k++) {
                        const v = cvs[face[k]];
                        if (v.z >= NEAR) allBehind = false;
                        mx += v.x; my += v.y; mz += v.z;
                    }
                    if (allBehind) continue;
                    const n = face.length;
                    mx /= n; my /= n; mz /= n;

                    const v0 = cvs[face[0]], v1 = cvs[face[1]], v2 = cvs[face[2]];
                    const ax = v1.x-v0.x, ay = v1.y-v0.y, az = v1.z-v0.z;
                    const bx = v2.x-v0.x, by = v2.y-v0.y, bz = v2.z-v0.z;
                    const nx = ay*bz - az*by;
                    const ny = az*bx - ax*bz;
                    const nz = ax*by - ay*bx;

                    if (nx*mx + ny*my + nz*mz >= 0) continue;

                    const clipped = [];
                    for (let k = 0; k < face.length; k++) {
                        const curr = cvs[face[k]];
                        const next = cvs[face[(k + 1) % face.length]];
                        const currIn = curr.z >= NEAR;
                        const nextIn = next.z >= NEAR;
                        if (currIn) clipped.push(curr);
                        if (currIn !== nextIn) {
                            const t = (NEAR - curr.z) / (next.z - curr.z);
                            clipped.push({
                                x: curr.x + t * (next.x - curr.x),
                                y: curr.y + t * (next.y - curr.y),
                                z: NEAR
                            });
                        }
                    }
                    if (clipped.length < 3) continue;

                    let brightness = 1;
                    const len = Math.sqrt(nx*nx + ny*ny + nz*nz);
                    if (len > 1e-9) {
                        let diff = (nx/len)*LX + (ny/len)*LY + (nz/len)*LZ;
                        if (diff < 0) diff = 0;
                        brightness = AMBIENT + diff * DIFFUSE;
                        if (brightness < 0.1) brightness = 0.1;
                    }

                    let avgZ = 0;
                    for (const v of clipped) avgZ += v.z;
                    avgZ /= clipped.length;

                    faceList.push({ verts: clipped, avgZ, color: obj.color, brightness, lineWidth: obj.lineWidth });
                }
            }
            faceList.sort((a, b) => b.avgZ - a.avgZ);

            for (const item of faceList) {
                const vs = item.verts;
                ctx.beginPath();
                ctx.moveTo(halfW + fov * vs[0].x / vs[0].z, halfH - fov * vs[0].y / vs[0].z);
                for (let k = 1; k < vs.length; k++) {
                    ctx.lineTo(halfW + fov * vs[k].x / vs[k].z, halfH - fov * vs[k].y / vs[k].z);
                }
                ctx.closePath();
                const col = applyLighting(item.color, item.brightness);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.strokeStyle = col;
                ctx.lineWidth = item.lineWidth;
                ctx.stroke();
            }
        }

        startAutoRender() {
            if (this._rafId) cancelAnimationFrame(this._rafId);
            let lastRender = performance.now();
            const loop = (now) => {
                if (now - lastRender >= FRAME_RATE - FRAME_TOLERANCE) {
                    lastRender = now;
                    this.render();
                }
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
