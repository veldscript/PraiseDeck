<script lang="ts">
	import OutputCard from '#lib/components/OutputCard.svelte';
	import OutputStage from '#lib/components/OutputStage.svelte';
	import SlideOutputContent from '#lib/components/SlideOutputContent.svelte';
	import type { OutputMode, Slide } from '#lib/types.ts';
	import { colorContrast } from '#lib/utils/color-contrast.ts';
	import type { SlideTextFit } from '#lib/utils/fit-slide-text.ts';

	let textFit = $state<SlideTextFit | null>(null);

	interface Props {
		slide?: Slide | null;
		label?: string;
		variant?: 'live' | 'selected' | 'next' | 'neutral';
		mode?: OutputMode | 'closed';
		displayLabel?: string | null;
		showTextFit?: boolean;
	}

	let {
		slide = null,
		label,
		variant = 'neutral',
		mode = 'live',
		displayLabel,
		showTextFit = false
	}: Props = $props();

	const isTextSlide = $derived(slide?.type === 'text' || slide?.type === 'bible');
	const contrast = $derived(
		showTextFit && isTextSlide && !slide?.theme?.background_image_path
			? colorContrast(
					slide?.theme?.text_color ?? '#faf7f2',
					slide?.theme?.background_color ?? '#151217'
				)
			: null
	);

	const broadcasting = $derived(variant === 'live' && mode === 'live');
	const frameClass = $derived(
		broadcasting ? 'is-live' : variant === 'selected' ? 'is-selected' : ''
	);

	const labelText = $derived(
		label ??
			(variant === 'live'
				? broadcasting
					? 'LIVE'
					: 'OUTPUT'
				: variant === 'selected'
					? 'SELECTED'
					: variant === 'next'
						? 'NEXT'
						: '')
	);

	const modeTag = $derived(
		variant === 'live' && mode !== 'live'
			? mode === 'test-pattern'
				? 'TEST'
				: mode.toUpperCase()
			: ''
	);
</script>

<div class="flex flex-col gap-1.5">
	{#if labelText}
		<div class="flex items-center justify-between gap-2">
			<span
				class={[
					'inline-flex items-center gap-1.5 text-label font-bold tracking-wide uppercase',
					{
						'text-live': broadcasting,
						'text-primary': variant === 'selected',
						'text-ink-muted': !broadcasting && variant !== 'selected'
					}
				]}
			>
				{#if broadcasting}
					<span class="ds-live-dot is-pulsing" aria-hidden="true"></span>
				{/if}
				<span>{labelText}</span>
			</span>
			{#if modeTag}
				<span
					class={[
						'ds-pill',
						{
							'tone-ready': mode === 'freeze' || mode === 'test-pattern',
							'tone-danger': mode === 'closed'
						}
					]}
				>
					{modeTag}
				</span>
			{:else if labelText && slide?.sectionLabel}
				<span class="truncate text-label text-ink-muted">{slide.sectionLabel}</span>
			{/if}
		</div>
	{/if}
	<div class="ds-preview-frame {frameClass}" style="width: 100%;">
		{#if mode === 'hidden' || mode === 'blank' || mode === 'closed'}
			<div class="text-center text-label opacity-80">
				{#if mode === 'closed'}
					Output closed
				{:else if mode === 'blank'}
					Blank screen
				{:else}
					Output hidden
				{/if}
			</div>
		{:else if mode === 'logo' || mode === 'test-pattern'}
			<OutputCard {mode} {displayLabel} />
		{:else if !slide && variant === 'next'}
			<span class="text-label opacity-80">No next slide</span>
		{:else}
			<OutputStage>
				<SlideOutputContent
					{slide}
					onFit={(fit) => {
						textFit = fit;
					}}
				/>
			</OutputStage>
		{/if}
	</div>
	{#if mode === 'live' && isTextSlide && textFit}
		{#if showTextFit}
			<div
				class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border bg-bg px-2.5 py-2 text-label text-ink-muted tabular-nums"
			>
				<span>
					Projected text <strong class="text-ink">{Math.floor(textFit.fontSize)} px</strong>
				</span>
				{#if Math.floor(textFit.fontSize) < Math.floor(textFit.preferredSize)}
					<span>Fit from {Math.floor(textFit.preferredSize)} px</span>
				{/if}
				{#if contrast !== null}
					<span>
						Contrast <strong class={contrast < 4.5 ? 'text-ready' : 'text-live'}>
							{contrast.toFixed(1)}:1
						</strong>
					</span>
				{/if}
			</div>
		{/if}
		{#if textFit.overflow || textFit.fontSize < 28}
			<p class="text-label text-ready" role="status">
				{#if textFit.overflow}Text exceeds the safe area.{:else}Text fits below 28 px.{/if}
				Split this into shorter slides for easier reading.
			</p>
		{/if}
		{#if showTextFit && contrast !== null && contrast < 4.5}
			<p class="text-label text-ready" role="status">
				Choose a text or background color with more contrast.
			</p>
		{/if}
	{/if}
</div>
