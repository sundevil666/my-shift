<template>
  <section v-if="stop && route" class="q-gutter-sm">
    <p class="text-caption">{{ $t('journey.warning') }}</p>
    <q-btn
      outline
      no-caps
      icon="map"
      :href="url"
      target="_blank"
      rel="noopener noreferrer"
      :label="$t('journey.google')"
    />
    <q-btn v-if="!opened" flat no-caps :label="$t('journey.map')" @click="opened = true" />
    <iframe
      v-if="opened"
      :key="query"
      :src="`https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`"
      :title="stop.name"
      loading="lazy"
      referrerpolicy="no-referrer-when-downgrade"
      style="width: 100%; height: 320px; border: 0; border-radius: 12px"
    />
  </section>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { BusRoute, BusStop } from 'src/models/app';
import { googleStopUrl, stopSearch } from 'src/core/journey';
const props = defineProps<{ route: BusRoute | undefined; stop: BusStop | undefined }>();
const opened = ref(false);
const query = computed(() => stopSearch(props.stop?.name ?? '', props.route?.name ?? ''));
const url = computed(() => googleStopUrl(query.value));
</script>
