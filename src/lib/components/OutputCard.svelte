<script lang="ts">
	import BrandMark from './BrandMark.svelte';
	import OutputScene from './OutputScene.svelte';

	let { mode, displayLabel }: { mode: 'test-pattern' | 'logo'; displayLabel?: string | null } =
		$props();
</script>

<div class="output-card">
	<canvas aria-hidden="true"><OutputScene {mode} /></canvas>
	{#if mode === 'test-pattern'}
		<div class="target">
			<strong>TEST OUTPUT</strong>
			{#if displayLabel}<span>{displayLabel}</span>{/if}
		</div>
	{:else}
		<BrandMark size="xl" />
		<span class="wordmark">PraiseDeck</span>
	{/if}
</div>

<style>
	.output-card {
		position: absolute;
		inset: 0;
		isolation: isolate;
		display: grid;
		place-items: center;
		align-content: center;
		gap: 4cqmin;
		color: #f8faff;
		background: #101e34;
		font-family: 'Inter Variable', Inter, 'Segoe UI', system-ui, sans-serif;
		line-height: 1;
		text-align: center;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: -1;
	}
	.target {
		width: 40cqmin;
		font-size: 4.5cqmin;
	}
	.target span {
		display: block;
		overflow: hidden;
		margin-top: 2cqmin;
		color: #a6e4ff;
		font-size: 3.2cqmin;
		line-height: 1.3;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.output-card :global(.pd-brand-mark) {
		width: 26cqmin;
		height: auto;
	}
	.wordmark {
		font-size: 9cqmin;
		font-weight: 800;
	}
</style>
