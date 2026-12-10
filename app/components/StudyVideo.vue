<template>
  <details class="my-5" @toggle="onToggle">
    <summary
      class="border-default text-highlighted hover:bg-elevated focus-visible:outline-primary cursor-pointer rounded-md border px-4 py-3 font-semibold focus-visible:outline-2"
    >
      <span class="ms-1">{{ label }}</span>
      <span v-if="duration" class="text-muted text-sm font-normal">{{ ' · ' + duration }}</span>
    </summary>
    <video
      v-if="hasOpened"
      ref="player"
      :aria-label="label"
      :src="src"
      class="mt-3 block aspect-[9/16] w-full rounded-md bg-black object-contain"
      controls
      playsinline
      preload="metadata"
    >
      <track v-if="captions" kind="captions" :src="captions" srclang="cs" label="Čeština" />
    </video>
  </details>
</template>

<script setup lang="ts">
defineProps<{
  src: string
  label: string
  duration?: string
  captions?: string
}>()

const hasOpened = ref(false)
const player = useTemplateRef<HTMLVideoElement>('player')

function onToggle(event: Event) {
  const disclosure = event.currentTarget as HTMLDetailsElement
  if (disclosure.open) {
    hasOpened.value = true
  } else {
    player.value?.pause()
  }
}
</script>
