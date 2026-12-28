<script setup lang="ts">
/** The dialog of `useLtConfirm()`. Opened through Nuxt UI's `useOverlay()`, never placed in a template */
import type { LtConfirmColor, LtConfirmLabels } from '../../types/confirm';

import UButton from '@nuxt/ui/components/Button.vue';
import UInput from '@nuxt/ui/components/Input.vue';
import UModal from '@nuxt/ui/components/Modal.vue';
import { computed, ref, useId } from 'vue';

const props = withDefaults(
  defineProps<{
    alternativeLabel?: string;
    cancelLabel?: string;
    color?: LtConfirmColor;
    confirmLabel?: string;
    description?: string;
    labels: LtConfirmLabels;
    requireText?: string;
    title: string;
  }>(),
  { alternativeLabel: undefined, cancelLabel: undefined, color: 'primary', confirmLabel: undefined, description: undefined, requireText: undefined },
);
const emit = defineEmits<{ close: [outcome: 'alternative' | 'cancel' | 'confirm'] }>();

const inputId = useId();
const typed = ref('');
const confirmed = computed(() => !props.requireText || typed.value.trim() === props.requireText.trim());

function submit(): void {
  if (confirmed.value) {
    emit('close', 'confirm');
  }
}

// `alertdialog`: a screen reader reads the text at once, not only the title
const content = {
  onOpenAutoFocus: (event: Event) => {
    const first = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[data-lt-initial-focus]');
    if (first) {
      event.preventDefault();
      first.focus();
    }
  },
  role: 'alertdialog',
};
</script>

<template>
  <UModal :close="false" :content="content" :description="description" :title="title" :ui="{ footer: 'flex-wrap justify-end' }">
    <template v-if="requireText" #body>
      <form class="flex flex-col gap-2" @submit.prevent="submit">
        <label class="text-sm" :for="inputId">{{ labels.requireText.replace('[text]', () => requireText ?? '') }}</label>
        <UInput :id="inputId" v-model="typed" autocomplete="off" data-lt-initial-focus />
      </form>
    </template>
    <template #footer>
      <UButton
        color="neutral"
        :data-lt-initial-focus="!requireText && color === 'error' ? '' : undefined"
        :label="cancelLabel ?? labels.cancel"
        variant="outline"
        @click="emit('close', 'cancel')"
      />
      <UButton v-if="alternativeLabel" color="error" :label="alternativeLabel" variant="outline" @click="emit('close', 'alternative')" />
      <UButton
        :color="color"
        :data-lt-initial-focus="!requireText && color !== 'error' ? '' : undefined"
        :disabled="!confirmed"
        :label="confirmLabel ?? labels.confirm"
        @click="submit"
      />
    </template>
  </UModal>
</template>
