import { createRenderer } from 'svelte/renderer';

type Layers = { fragment: DocumentFragment; element: Element; text: Text; comment: Comment };
type LayerNode = Element | Text | Comment;
type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function strip(colours: string[], y: number): Paint {
	return (ctx, w, h) => {
		const edge = (i: number) => Math.round(w * (0.15 + (0.7 * i) / colours.length));
		colours.forEach((colour, i) => {
			ctx.fillStyle = colour;
			ctx.fillRect(edge(i), Math.round(y * h), edge(i + 1) - edge(i), Math.round(h * 0.12));
		});
	};
}

const paint: Record<string, Paint> = {
	'colour-bars': strip(['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f'], 0.1),
	'grey-steps': strip(
		['#000', '#111', '#333', '#555', '#777', '#999', '#bbb', '#ddd', '#eee', '#fff'],
		0.78
	),
	'alignment-grid'(ctx, w, h) {
		const unit = Math.min(w, h);
		const line = Math.max(1, Math.round(unit / 360));
		ctx.fillStyle = '#101824';
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = '#364459';
		for (let i = 1; i < 16; i++) ctx.fillRect(Math.round((i * w) / 16), 0, line, h);
		for (let i = 1; i < 9; i++) ctx.fillRect(0, Math.round((i * h) / 9), w, line);

		// The outer frame exposes cropping; the inset gives a 5% overscan reference.
		ctx.lineWidth = line * 2;
		ctx.strokeStyle = '#fff';
		ctx.strokeRect(line, line, w - 2 * line, h - 2 * line);
		ctx.strokeStyle = '#64d8ff';
		ctx.lineWidth = line;
		ctx.setLineDash([line * 5, line * 3]);
		ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
		ctx.setLineDash([]);
		ctx.fillStyle = '#64d8ff';
		ctx.fillRect(0, (h - line) / 2, w, line);
		ctx.fillRect((w - line) / 2, 0, line, h);
		ctx.beginPath();
		ctx.arc(w / 2, h / 2, unit * 0.25, 0, Math.PI * 2);
		ctx.fillStyle = '#0a101a';
		ctx.fill();
		ctx.strokeStyle = '#fff';
		ctx.lineWidth = line * 1.5;
		ctx.stroke();
	},
	'logo-light'(ctx, w, h) {
		const glow = ctx.createRadialGradient(
			w / 2,
			h * 0.4,
			0,
			w / 2,
			h * 0.4,
			Math.hypot(w, h) * 0.56
		);
		glow.addColorStop(0, '#203e6b');
		glow.addColorStop(0.55, '#101e34');
		glow.addColorStop(1, '#080e19');
		ctx.fillStyle = glow;
		ctx.fillRect(0, 0, w, h);
		// Fine, concentric arcs echo the blue in the mark without moving behind it.
		ctx.strokeStyle = 'rgb(130 182 255 / 0.09)';
		ctx.lineWidth = Math.max(1, h / 900);
		for (const radius of [0.82, 0.88, 1]) {
			ctx.beginPath();
			ctx.arc(w / 2, h * 0.4, h * radius, 0, Math.PI * 2);
			ctx.stroke();
		}
	}
};

// A detached fragment gives Svelte native ordering and anchors. Only the canvas is displayed.
export default createRenderer<Layers>({
	createFragment: () => document.createDocumentFragment(),
	createElement: (name) => document.createElement(name),
	createText: (data) => document.createTextNode(data),
	createComment: (data) => document.createComment(data),
	getNodeType: (node) =>
		node instanceof Element
			? 'element'
			: node instanceof Text
				? 'text'
				: node instanceof Comment
					? 'comment'
					: 'fragment',
	getText: (node) => node.data,
	setText: (node, text) => (node.data = text),
	getAttribute: (node, name) => node.getAttribute(name),
	setAttribute: (node, key, value) => node.setAttribute(key, value),
	removeAttribute: (node, key) => node.removeAttribute(key),
	hasAttribute: (node, key) => node.hasAttribute(key),
	getFirstChild: (node) => node.firstChild as LayerNode | null,
	getLastChild: (node) => node.lastChild as LayerNode | null,
	getNextSibling: (node) => node.nextSibling as LayerNode | null,
	getParent: (node) => node.parentNode as Element | DocumentFragment | null,
	insert: (parent, node, anchor) => parent.insertBefore(node, anchor),
	remove: (node) => node.remove(),
	addEventListener: (node, type, handler, options) => node.addEventListener(type, handler, options),
	removeEventListener: (node, type, handler, options) =>
		node.removeEventListener(type, handler, options),
	embed({ parent }) {
		if (!(parent instanceof HTMLCanvasElement)) throw new Error('Output scenes require a canvas');
		const container = document.createDocumentFragment();
		const ctx = parent.getContext('2d');
		if (!ctx) return { container };
		const draw = () => {
			const { width, height } = ctx.canvas;
			if (!width || !height) return;
			for (const layer of container.children) paint[layer.localName](ctx, width, height);
		};
		const changes = new MutationObserver(draw);
		changes.observe(container, { childList: true });
		const sizes = new ResizeObserver(([entry]) => {
			const pixels = entry.devicePixelContentBoxSize?.[0];
			parent.width = pixels?.inlineSize ?? Math.round(entry.contentRect.width * devicePixelRatio);
			parent.height = pixels?.blockSize ?? Math.round(entry.contentRect.height * devicePixelRatio);
			draw();
		});
		sizes.observe(parent, { box: 'device-pixel-content-box' });
		return {
			container,
			destroy() {
				sizes.disconnect();
				changes.disconnect();
			}
		};
	}
});
