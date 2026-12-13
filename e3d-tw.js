(function() {
    const EXT_ID = 'simple3d';
    const NEAR = 2;

    class Simple3D {
        constructor(runtime) {
            this.runtime = runtime;
            this.canvas = null;
            this.ctx = null;
            this.objects = [];
            this.bgColor = '#101018';
            this.camera = {
                pos: { x: 0, y: 0, z: -600 },
                rot: { x: 0, y: 0, z: 0 },
                fov: 500
            };
            this._rafId = null;
            this._autoSpin = false;
        }

        getInfo() {
            return {
                id: EXT_ID,
                name: '简易3D',
                color1: '#4a90d9',
                color2: '#357abd',
                blocks: [
                    { opcode: 'createCanvas', blockType: Scratch.BlockType.COMMAND, text: '创建3D画布' },
                    { opcode: 'removeCanvas', blockType: Scratch.BlockType.COMMAND, text: '删除3D画布' },
                    { opcode: 'clearScene', blockType: Scratch.BlockType.COMMAND, text: '清除所有物体' },
                    {
                        opcode: 'setBackground',
                        blockType: Scratch.BlockType.COMMAND,
                        text: '设置3D背景色 [COLOR]',
                        arguments: { COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#101018' } }
                    },
                    '---',
                    {
                        opcode: 'addCube',
                        blockType: Scratch.BlockType.COMMAND,
                        text: '添加立方体 边长 [SIZE] 位置 [X] [Y] [Z] 颜色 [COLOR]',
                        arguments: {
                            SIZE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 150 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ff8833' }
                        }
                    },
                    {
                        opcode: 'addSphere',
                        blockType: Scratch.BlockType.COMMAND,
                        text: '添加球体 半径 [R] 位置 [X] [Y] [Z] 颜色 [COLOR]',
                        arguments: {
                            R: { type: Scratch.ArgumentType.NUMBER, defaultValue: 80 },
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 200 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#33bbff' }
                        }
                    },
                    {
                        opcode: 'addLine',
                        blockType: Scratch.BlockType.COMMAND,
                        text: '添加线段 从 [X1] [Y1] [Z1] 到 [X2] [Y2] [Z2] 颜色 [COLOR]',
                        arguments: {
                            X1: { type: Scratch.ArgumentType.NUMBER, defaultValue: -200 },
                            Y1: { type: Scratch.ArgumentType.NUMBER, defaultValue: -150 },
                            Z1: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            X2: { type: Scratch.ArgumentType.NUMBER, defaultValue: 200 },
                            Y2: { type: Scratch.ArgumentType.NUMBER, defaultValue: -150 },
                            Z2: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#666666' }
                        }
                    },
                    '---',
                    {
                        opcode: 'setCamera',
                        blockType: Scratch.BlockType.COMMAND,
                        text: '设置相机 位置 [X] [Y] [Z] 旋转 [RX] [RY] [RZ] 度',
                        arguments: {
                            X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            Z: { type: Scratch.ArgumentType.NUMBER, defaultValue: -600 },
                            RX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            RY: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            RZ: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
                        }
                    },
                    {
                        opcode: 'rotateCamera',
                        blockType: Scratch.BlockType.COMMAND,
                        text: '旋转相机 [RX] [RY] [RZ] 度',
                        arguments: {
                            RX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
                            RY: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
                            RZ: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
                        }
                    },
                    '---',
                    { opcode: 'render', blockType: Scratch.BlockType.COMMAND, text: '渲染3D' },
                    { opcode: 'startAutoRender', blockType: Scratch.BlockType.COMMAND, text: '开始自动渲染' },
                    { opcode: 'stopAutoRender', blockType: Scratch.BlockType.COMMAND, text: '停止自动渲染' },
                    '---',
                    { opcode: 'demoScene', blockType: Scratch.BlockType.COMMAND, text: '一键演示（旋转立方体）' }
                ]
            };
        }

        _num(v) {
            const n = Number(v);
            return isNaN(n) ? 0 : n;
        }

        createCanvas() {
            if (this.canvas) return;
            const renderer = this.runtime && this.runtime.renderer;
            const stageCanvas = renderer && renderer.canvas;
            if (!stageCanvas) {
                console.warn('[简易3D] 找不到舞台画布');
                return;
            }
            const parent = stageCanvas.parentElement;
            if (!parent) return;
            if (window.getComputedStyle(parent).position === 'static') {
                parent.style.position = 'relative';
            }
            const canvas = document.createElement('canvas');
            canvas.width = 480;
            canvas.height = 360;
            canvas.style.position = 'absolute';
            canvas.style.left = '0';
            canvas.style.top = '0';
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            canvas.style.pointerEvents = 'none';
            canvas.style.zIndex = '10';
            parent.appendChild(canvas);
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';
        }

        removeCanvas() {
            this.stopAutoRender();
            if (this.canvas && this.canvas.parentElement) {
                this.canvas.parentElement.removeChild(this.canvas);
            }
            this.canvas = null;
            this.ctx = null;
        }

        clearScene() {
            this.objects = [];
        }

        setBackground(args) {
            this.bgColor = args.COLOR || '#101018';
        }

        addCube(args) {
            const size = this._num(args.SIZE);
            const cx = this._num(args.X);
            const cy = this._num(args.Y);
            const cz = this._num(args.Z);
            const h = size / 2;
            const vertices = [
                [cx - h, cy - h, cz - h], [cx + h, cy - h, cz - h],
                [cx + h, cy + h, cz - h], [cx - h, cy + h, cz - h],
                [cx - h, cy - h, cz + h], [cx + h, cy - h, cz + h],
                [cx + h, cy + h, cz + h], [cx - h, cy + h, cz + h]
            ];
            const edges = [
                [0,1],[1,2],[2,3],[3,0],
                [4,5],[5,6],[6,7],[7,4],
                [0,4],[1,5],[2,6],[3,7]
            ];
            this.objects.push({ vertices, edges, color: args.COLOR || '#ff8833' });
        }

        addSphere(args) {
            const r = this._num(args.R);
            const cx = this._num(args.X);
            const cy = this._num(args.Y);
            const cz = this._num(args.Z);
            const color = args.COLOR || '#33bbff';

            const vertices = [];
            const edges = [];
            const meridians = 6;
            const segments = 12;
            for (let m = 0; m < meridians; m++) {
                const lon = (m / meridians) * Math.PI * 2;
                let prevIdx = -1;
                for (let s = 0; s <= segments; s++) {
                    const lat = -Math.PI / 2 + (s / segments) * Math.PI;
                    vertices.push([
                        cx + r * Math.cos(lat) * Math.cos(lon),
                        cy + r * Math.sin(lat),
                        cz + r * Math.cos(lat) * Math.sin(lon)
                    ]);
                    const idx = vertices.length - 1;
                    if (prevIdx >= 0) edges.push([prevIdx, idx]);
                    prevIdx = idx;
                }
            }
            const parallels = 4;
            const circSeg = 16;
            for (let p = 1; p <= parallels; p++) {
                const lat = -Math.PI / 2 + (p / (parallels + 1)) * Math.PI;
                let prevIdx = -1;
                for (let s = 0; s <= circSeg; s++) {
                    const lon = (s / circSeg) * Math.PI * 2;
                    vertices.push([
                        cx + r * Math.cos(lat) * Math.cos(lon),
                        cy + r * Math.sin(lat),
                        cz + r * Math.cos(lat) * Math.sin(lon)
                    ]);
                    const idx = vertices.length - 1;
                    if (prevIdx >= 0) edges.push([prevIdx, idx]);
                    prevIdx = idx;
                }
            }
            this.objects.push({ vertices, edges, color });
        }

        addLine(args) {
            const vertices = [
                [this._num(args.X1), this._num(args.Y1), this._num(args.Z1)],
                [this._num(args.X2), this._num(args.Y2), this._num(args.Z2)]
            ];
            this.objects.push({ vertices, edges: [[0, 1]], color: args.COLOR || '#ffffff' });
        }

        setCamera(args) {
            this.camera.pos.x = this._num(args.X);
            this.camera.pos.y = this._num(args.Y);
            this.camera.pos.z = this._num(args.Z);
            this.camera.rot.x = this._num(args.RX) * Math.PI / 180;
            this.camera.rot.y = this._num(args.RY) * Math.PI / 180;
            this.camera.rot.z = this._num(args.RZ) * Math.PI / 180;
        }

        rotateCamera(args) {
            this.camera.rot.x += this._num(args.RX) * Math.PI / 180;
            this.camera.rot.y += this._num(args.RY) * Math.PI / 180;
            this.camera.rot.z += this._num(args.RZ) * Math.PI / 180;
        }

        _worldToCamera(x, y, z) {
            let px = x - this.camera.pos.x;
            let py = y - this.camera.pos.y;
            let pz = z - this.camera.pos.z;

            let rz = -this.camera.rot.z;
            let cz = Math.cos(rz), sz = Math.sin(rz);
            let nx = px * cz - py * sz;
            let ny = px * sz + py * cz;
            px = nx; py = ny;

            let ry = -this.camera.rot.y;
            let cy = Math.cos(ry), sy = Math.sin(ry);
            nx = px * cy + pz * sy;
            let nz1 = -px * sy + pz * cy;
            px = nx; pz = nz1;

            let rx = -this.camera.rot.x;
            let cx = Math.cos(rx), sx = Math.sin(rx);
            ny = py * cx - pz * sx;
            let nz2 = py * sx + pz * cx;
            py = ny; pz = nz2;

            return { x: px, y: py, z: pz };
        }

        _project(p) {
            const f = this.camera.fov;
            return {
                x: this.canvas.width / 2 + f * p.x / p.z,
                y: this.canvas.height / 2 - f * p.y / p.z
            };
        }

        _clip(p1, p2) {
            if (p1.z < NEAR && p2.z < NEAR) return null;
            if (p1.z < NEAR) {
                const t = (NEAR - p1.z) / (p2.z - p1.z);
                return [
                    { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y), z: NEAR },
                    p2
                ];
            }
            if (p2.z < NEAR) {
                const t = (NEAR - p2.z) / (p1.z - p2.z);
                return [
                    p1,
                    { x: p2.x + t * (p1.x - p2.x), y: p2.y + t * (p1.y - p2.y), z: NEAR }
                ];
            }
            return [p1, p2];
        }

        render() {
            if (!this.ctx || !this.canvas) return;
            const ctx = this.ctx;
            ctx.fillStyle = this.bgColor;
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

            for (const obj of this.objects) {
                ctx.strokeStyle = obj.color;
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (const e of obj.edges) {
                    const a = obj.vertices[e[0]];
                    const b = obj.vertices[e[1]];
                    if (!a || !b) continue;
                    const ca = this._worldToCamera(a[0], a[1], a[2]);
                    const cb = this._worldToCamera(b[0], b[1], b[2]);
                    const cl = this._clip(ca, cb);
                    if (!cl) continue;
                    const sa = this._project(cl[0]);
                    const sb = this._project(cl[1]);
                    ctx.moveTo(sa.x, sa.y);
                    ctx.lineTo(sb.x, sb.y);
                }
                ctx.stroke();
            }
        }

        startAutoRender() {
            if (this._rafId) return;
            const loop = () => {
                if (this._autoSpin) {
                    this.camera.rot.y += 0.01;
                }
                this.render();
                this._rafId = requestAnimationFrame(loop);
            };
            this._rafId = requestAnimationFrame(loop);
        }

        stopAutoRender() {
            if (this._rafId) {
                cancelAnimationFrame(this._rafId);
                this._rafId = null;
            }
        }

        demoScene() {
            this.createCanvas();
            this.clearScene();
            this.bgColor = '#101018';
            this.camera.pos.x = 0;
            this.camera.pos.y = 0;
            this.camera.pos.z = -600;
            this.camera.rot.x = 0;
            this.camera.rot.y = 0;
            this.camera.rot.z = 0;

            this.addCube({ SIZE: 150, X: 0, Y: 0, Z: 0, COLOR: '#ff8833' });
            this.addSphere({ R: 70, X: 220, Y: 80, Z: 80, COLOR: '#33bbff' });
            this.addLine({
                X1: -220, Y1: -150, Z1: -100,
                X2: 220, Y2: -150, Z2: -100,
                COLOR: '#555566'
            });

            this._autoSpin = true;
            if (!this._rafId) this.startAutoRender();
        }
    }

    Scratch.extensions.register(new Simple3D());
})();