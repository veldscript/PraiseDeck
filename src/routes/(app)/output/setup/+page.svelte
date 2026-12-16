<script lang="ts">
	import { onMount } from 'svelte';
	import { tryElectron } from '#lib/electron.ts';
	import { outputStore } from '#lib/output/state.svelte.ts';
	import DisplayPicker from '#lib/components/DisplayPicker.svelte';
	import Button from '#lib/components/Button.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PreviewFrame from '#lib/components/PreviewFrame.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import ToastRelay from '#lib/components/ToastRelay.svelte';
	import type { DisplayInfo } from '#lib/types.ts';

	let displays = $state<DisplayInfo[]>([]);
	let selectedDisplayId = $state<number | null>(null);
	let notice = $state('');
	let error = $state('');
	let isBusy = $state(false);

	onMount(async () => {
		await outputStore.refreshState();
		await refreshDisplays();
	});

	async function runDisplayAction(action: () => Promise<void>, fallback: string) {
		error = '';
		notice = '';
		isBusy = true;
		try {
			await action();
		} catch (err) {
			error = err instanceof Error ? err.message : fallback;
		} finally {
			isBusy = false;
		}
	}

	async function refreshDisplays() {
		const api = tryElectron();
		if (!api) return;
		try {
			displays = await api.displays.getAll();
			if (
				outputStore.state.targetDisplayId !== null &&
				displays.some((d) => d.id === outputStore.state.targetDisplayId)
			) {
				selectedDisplayId = outputStore.state.targetDisplayId;
			} else {
				const primary = displays.find((d) => d.isPrimary);
				const external = displays.find((d) => !d.isPrimary);
				selectedDisplayId = external?.id ?? primary?.id ?? null;
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Could not inspect connected displays.';
		}
	}

	async function handleSelectDisplay(id: number) {
		selectedDisplayId = id;
		const api = tryElectron();
		if (!api) return;
		await runDisplayAction(async () => {
			await api.displays.select(id);
			await outputStore.refreshState();
		}, 'Could not save the selected target display.');
	}

	async function handleMoveOutput() {
		if (selectedDisplayId === null) return;
		const displayId = selectedDisplayId;
		const api = tryElectron();
		if (!api) return;
		await runDisplayAction(async () => {
			if (!outputStore.state.liveWindowOpen) {
				await outputStore.openWindow();
			}
			await api.displays.moveOutput(displayId);
			await outputStore.refreshState();
			await refreshDisplays();
			notice = `Output is active on ${outputStore.state.actualDisplayLabel ?? outputStore.state.targetDisplayLabel ?? 'the selected display'}.`;
		}, 'Could not move output to that display.');
	}

	async function handleFullscreen() {
		const api = tryElectron();
		if (!api) return;
		await runDisplayAction(async () => {
			await api.displays.setFullscreen(!outputStore.state.isFullscreen);
			await outputStore.refreshState();
		}, 'Could not toggle fullscreen.');
	}

	async function handleTestPattern() {
		const api = tryElectron();
		if (!api) return;
		await runDisplayAction(async () => {
			await api.displays.testPattern(!isTestPattern);
			await outputStore.refreshState();
		}, 'Could not toggle the test pattern.');
	}

	async function handleOpenOutput() {
		await runDisplayAction(async () => {
			await outputStore.openWindow();
			await refreshDisplays();
			notice = 'Output window opened.';
		}, 'Could not open the live output window.');
	}

	const statusMode = $derived(outputStore.state.liveWindowOpen ? outputStore.state.mode : 'hidden');
	const isTestPattern = $derived(statusMode === 'test-pattern');
	const projectedSlide = $derived(
		outputStore.state.mode === 'freeze'
			? (outputStore.state.frozenSlide ?? outputStore.state.currentSlide)
			: outputStore.state.currentSlide
	);
	const hasMismatch = $derived(
		outputStore.state.liveWindowOpen &&
			outputStore.state.targetDisplayId !== null &&
			outputStore.state.actualDisplayId !== null &&
			outputStore.state.targetDisplayId !== outputStore.state.actualDisplayId
	);
</script>

<div class="flex h-full flex-col">
	<ToastRelay {error} message={notice} />

	<!-- Header -->
	<div class="ds-page-header">
		<div>
			<h2 class="text-headline font-bold text-ink">Output setup</h2>
			<p class="mt-0.5 text-body text-ink-muted">
				Choose a display and check what the audience sees.
			</p>
		</div>
		<Button variant="neutral" onclick={refreshDisplays} disabled={isBusy}>
			<Icon name="refresh" size={15} />
			<span>Refresh displays</span>
		</Button>
	</div>

	<div class="flex-1 overflow-auto p-4">
		<div class="mx-auto max-w-6xl space-y-4">
			{#if outputStore.state.displayDisconnected}
				<div class="ds-confirm-bar" role="alert">
					<div class="flex items-start gap-2.5">
						<Icon name="alert-triangle" size={18} class="mt-0.5 text-danger" />
						<div>
							<p class="text-body font-semibold text-ink">Target projector disconnected</p>
							<p class="text-label text-ink-muted">
								Live audience output was hidden safely so content stays off the operator screen.
								Reconnect the cable, refresh displays, and move output to resume.
							</p>
						</div>
					</div>
					<Button variant="primary" size="sm" onclick={refreshDisplays} disabled={isBusy}>
						<Icon name="refresh" size={14} />
						<span>Scan displays</span>
					</Button>
				</div>
			{:else if hasMismatch}
				<div
					role="status"
					class="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ready/40 bg-ready-soft px-4 py-3 text-ink"
				>
					<div class="flex items-center gap-2 text-body">
						<Icon name="alert-triangle" size={16} class="text-ready" />
						<span>
							Target is <strong>{outputStore.state.targetDisplayLabel}</strong>, but the output
							window is currently on <strong>{outputStore.state.actualDisplayLabel}</strong>.
						</span>
					</div>
					<Button variant="primary" size="sm" onclick={handleMoveOutput} disabled={isBusy}>
						Move to target
					</Button>
				</div>
			{/if}

			<!-- Live output window telemetry -->
			<section class="ds-card flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
				<div class="flex flex-wrap items-center gap-2">
					<h3 class="text-title font-semibold text-ink">Live output</h3>
					{#if outputStore.state.liveWindowOpen}
						<StatusBadge mode={statusMode} />
						<span class="ds-pill">
							{outputStore.state.isFullscreen ? 'Fullscreen' : 'Windowed'}
						</span>
					{:else}
						<span class="ds-pill tone-danger">Closed</span>
					{/if}
				</div>
				<p class="text-body text-ink-muted">
					Target: <strong class="text-ink">
						{outputStore.state.targetDisplayLabel ?? 'Not set'}
					</strong>
				</p>
				{#if outputStore.state.liveWindowOpen}
					<p class="text-body text-ink-muted">
						Showing on: <strong class="text-ink">
							{outputStore.state.actualDisplayLabel ?? 'Determining display…'}
						</strong>
					</p>
				{:else}
					<div class="ml-auto">
						<Button variant="neutral" onclick={handleOpenOutput} disabled={isBusy}>
							<Icon name="monitor" size={15} />
							<span>Open live window</span>
						</Button>
					</div>
				{/if}
			</section>

			<div class="setup-grid">
				<section class="ds-card p-4">
					<div class="mb-3">
						<h3 class="text-title font-semibold text-ink">Available displays</h3>
					</div>

					<DisplayPicker
						{displays}
						selectedId={selectedDisplayId}
						actualId={outputStore.state.actualDisplayId}
						onSelect={handleSelectDisplay}
					/>

					{#if displays.length === 1}
						<div class="mt-3 rounded-md border border-ready/35 bg-ready-soft p-3">
							<p class="text-body text-ink">
								Only one display detected. Use extended display mode to keep the operator screen
								separate.
							</p>
						</div>
					{/if}
					<div class="mt-4">
						<Button
							variant="primary"
							onclick={handleMoveOutput}
							disabled={selectedDisplayId === null || isBusy}
						>
							<Icon name="monitor" size={15} />
							<span>Open on selected display</span>
						</Button>
					</div>
				</section>
				<section class="ds-card min-w-0 p-4">
					<h3 class="mb-3 text-title font-semibold text-ink">Output preview</h3>
					<PreviewFrame
						slide={projectedSlide}
						variant="live"
						mode={outputStore.state.liveWindowOpen ? statusMode : 'closed'}
						displayLabel={outputStore.state.actualDisplayLabel ??
							outputStore.state.targetDisplayLabel}
						label=""
					/>
					<div class="mt-3 flex flex-wrap gap-2">
						<Button
							variant="neutral"
							onclick={handleFullscreen}
							disabled={!outputStore.state.liveWindowOpen || isBusy}
						>
							<Icon name={outputStore.state.isFullscreen ? 'minimize' : 'maximize'} size={15} />
							<span>{outputStore.state.isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span>
						</Button>
						<Button
							variant={isTestPattern ? 'primary' : 'neutral'}
							pressed={isTestPattern}
							onclick={handleTestPattern}
							disabled={!outputStore.state.liveWindowOpen || isBusy}
						>
							<Icon name="sliders" size={15} />
							<span>{isTestPattern ? 'Stop test pattern' : 'Test pattern'}</span>
						</Button>
					</div>
					{#if isTestPattern}
						<p class="mt-3 text-body text-ink-muted">
							Check the projector: all four white edges should be visible, the circle round and the
							grey steps distinct.
						</p>
					{/if}
				</section>
			</div>
		</div>
	</div>
</div>

<style>
	.setup-grid {
		display: grid;
		grid-template-columns: minmax(320px, 2fr) minmax(0, 3fr);
		align-items: start;
		gap: 16px;
	}
	@media (max-width: 880px) {
		.setup-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
