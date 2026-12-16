<script lang="ts">
	let { mode }: { mode: 'logo' | 'test-pattern' } = $props();
</script>

{#if mode === 'test-pattern'}
	<alignment-grid></alignment-grid>
	<colour-bars></colour-bars>
	<grey-steps></grey-steps>
{:else}
	<logo-light></logo-light>
{/if}
