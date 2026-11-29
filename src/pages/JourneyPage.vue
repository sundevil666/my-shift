<template>
  <q-page padding class="page-shell journey-page">
    <h1>{{ t('journey.title') }}</h1>
    <p>{{ t('journey.subtitle') }}</p>
    <q-card v-if="!mode" flat bordered class="q-mb-lg">
      <q-card-section>
        <h2>{{ t('journey.startQuestion') }}</h2>
        <div class="journey-choices">
          <q-btn
            outline
            no-caps
            icon="explore"
            :label="t('journey.guide')"
            @click="mode = 'guided'"
          />
          <q-btn
            outline
            no-caps
            icon="directions_bus"
            :label="t('journey.known')"
            @click="mode = 'known'"
          />
        </div>
      </q-card-section>
    </q-card>
    <q-card v-if="mode === 'guided' && !guidedSelected" flat bordered class="q-mb-lg">
      <q-card-section>
        <q-btn
          flat
          dense
          no-caps
          icon="arrow_back"
          :label="t('journey.changeWay')"
          @click="mode = null"
        />
        <h2>{{ t('journey.where') }}</h2>
        <p>{{ t('journey.cityHelp') }}</p>
        <q-input v-model="search" outlined clearable :label="t('journey.city')" debounce="200">
          <template #prepend><q-icon name="location_city" /></template>
        </q-input>
        <p class="text-caption">{{ t('journey.missing') }}</p>
        <q-list v-if="search?.trim()" separator class="journey-stops">
          <q-item
            v-for="item in allStops"
            :key="item.stop.id"
            clickable
            @click="pick(item.route.id, item.stop.id)"
          >
            <q-item-section avatar><q-icon name="directions_bus" color="primary" /></q-item-section>
            <q-item-section
              ><q-item-label>{{ item.stop.name }}</q-item-label
              ><q-item-label caption
                >{{ item.route.code }} · {{ item.route.name }}</q-item-label
              ></q-item-section
            >
            <q-item-section side><q-icon name="chevron_right" /></q-item-section>
          </q-item>
        </q-list>
        <p v-if="search?.trim() && !allStops.length" role="status">{{ t('journey.noStops') }}</p>
      </q-card-section>
    </q-card>
    <q-stepper
      v-if="mode === 'known' || guidedSelected"
      v-model="step"
      flat
      bordered
      vertical
      color="primary"
    >
      <q-step :name="1" :title="t('journey.line')" icon="directions_bus" :done="step > 1">
        <q-select
          v-model="routeId"
          outlined
          emit-value
          map-options
          :options="routeOptions"
          :label="t('journey.line')"
          @update:model-value="stopId = null"
        />
        <q-btn
          class="q-mt-md"
          color="primary"
          no-caps
          :disable="!route"
          :label="t('journey.next')"
          @click="step = 2"
        />
      </q-step>
      <q-step :name="2" :title="t('journey.stop')" icon="place" :done="step > 2">
        <q-select
          v-model="stopId"
          outlined
          emit-value
          map-options
          :options="stopOptions"
          :label="t('journey.stop')"
        />
        <div v-if="stop" class="q-mt-md">
          <h2>{{ t('journey.originTitle') }}</h2>
          <p>{{ t('journey.originHelp') }}</p>
          <q-input v-model="origin" outlined clearable :label="t('journey.address')" />
          <div class="q-gutter-sm q-mt-sm">
            <q-btn
              outline
              no-caps
              icon="my_location"
              :loading="locating"
              :label="t('journey.locate')"
              @click="locate"
            />
            <q-btn
              outline
              no-caps
              icon="directions_walk"
              :href="walkingUrl"
              target="_blank"
              rel="noopener noreferrer"
              :label="t('journey.walk')"
            />
          </div>
          <p class="text-caption">{{ t('journey.locationPrivacy') }}</p>
          <p v-if="locationError" role="status" class="text-negative">{{ locationError }}</p>
        </div>
        <StopLocation :route="route" :stop="stop" />
        <div class="q-gutter-sm q-mt-md">
          <q-btn flat no-caps :label="t('journey.back')" @click="step = 1" />
          <q-btn
            color="primary"
            no-caps
            :disable="!stop"
            :label="t('journey.next')"
            @click="step = 3"
          />
        </div>
      </q-step>
      <q-step :name="3" :title="t('journey.shiftDate')" icon="event" :done="step > 3">
        <div class="q-gutter-md">
          <q-input v-model="date" outlined type="date" :label="t('journey.date')" />
          <q-select
            v-model="shiftId"
            outlined
            emit-value
            map-options
            :options="shiftOptions"
            :label="t('journey.shift')"
          />
          <q-input
            v-model.number="walk"
            outlined
            type="number"
            min="0"
            max="240"
            :label="t('journey.walkMinutes')"
          />
          <q-input
            v-model.number="buffer"
            outlined
            type="number"
            min="0"
            max="120"
            :label="t('journey.buffer')"
          />
          <p>{{ t('journey.manual') }}</p>
          <q-btn flat no-caps :label="t('journey.back')" @click="step = 2" />
          <q-btn
            color="primary"
            no-caps
            :disable="!valid"
            :label="t('journey.next')"
            @click="step = 4"
          />
        </div>
      </q-step>
      <q-step :name="4" :title="t('journey.result')" icon="route">
        <template v-if="times && stop && route">
          <h2>{{ route.code }} · {{ stop.name }}</h2>
          <p>
            {{ t('journey.departure') }}: <strong>{{ format(times.bus) }}</strong>
          </p>
          <p>
            {{ t('journey.leave') }}: <strong>{{ format(times.leave) }}</strong>
          </p>
          <q-btn
            outline
            no-caps
            icon="directions_walk"
            :href="walkingUrl"
            target="_blank"
            rel="noopener noreferrer"
            :label="t('journey.walk')"
          />
          <p class="text-caption">{{ t('journey.warning') }}</p>
          <div class="q-gutter-sm q-mt-md">
            <q-btn flat no-caps :label="t('journey.back')" @click="step = 3" />
            <q-btn color="primary" no-caps :label="t('journey.save')" @click="save" />
          </div>
        </template>
        <p v-else>{{ t('journey.unavailable') }}</p>
      </q-step>
    </q-stepper>
    <q-card v-if="mode === 'known' || guidedSelected" flat bordered class="q-mt-lg">
      <q-card-section>
        <h2>{{ t('journey.all') }}</h2>
        <p>{{ t('journey.missing') }}</p>
        <q-input v-model="search" outlined clearable :label="t('journey.search')" />
        <q-list separator class="journey-stops q-mt-md">
          <q-item
            v-for="item in allStops"
            :key="item.stop.id"
            clickable
            @click="pick(item.route.id, item.stop.id)"
          >
            <q-item-section
              ><q-item-label>{{ item.stop.name }}</q-item-label
              ><q-item-label caption>{{ item.route.code }}</q-item-label></q-item-section
            >
            <q-item-section side><q-icon name="place" /></q-item-section>
          </q-item>
        </q-list>
      </q-card-section>
    </q-card>
  </q-page>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useAppStore } from 'src/stores/app-store';
import { dhlBusRoutes } from 'src/core/dhl-bus-routes';
import { dateKey } from 'src/core/schedule';
import { journeyTimes, stopSearch } from 'src/core/journey';
import StopLocation from 'src/components/StopLocation.vue';
const app = useAppStore();
const { t, locale } = useI18n();
const $q = useQuasar();
const step = ref(1);
const mode = ref<'guided' | 'known' | null>(null);
const guidedSelected = ref(false);
const origin = ref('');
const locating = ref(false);
const locationError = ref('');
function locate() {
  locationError.value = '';
  if (!navigator.geolocation) {
    locationError.value = t('journey.locationFailed');
    return;
  }
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      origin.value = `${coords.latitude},${coords.longitude}`;
      locating.value = false;
    },
    () => {
      locationError.value = t('journey.locationFailed');
      locating.value = false;
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
  );
}
const routeId = ref(app.activeProfile.transport.busRouteId);
const stopId = ref(app.activeProfile.transport.busStopId);
const shiftId = ref(app.shifts[0]?.id ?? '');
const date = ref(dateKey(new Date()));
const walk = ref(10);
const buffer = ref(5);
const search = ref('');
const route = computed(() => dhlBusRoutes.find((r) => r.id === routeId.value));
const stop = computed(() => route.value?.stops.find((s) => s.id === stopId.value));
const shift = computed(() => app.shifts.find((s) => s.id === shiftId.value));
const routeOptions = dhlBusRoutes.map((r) => ({ label: `${r.code} · ${r.name}`, value: r.id }));
const stopOptions = computed(
  () => route.value?.stops.map((s) => ({ label: s.name, value: s.id })) ?? [],
);
const shiftOptions = computed(() =>
  app.shifts.map((s) => ({
    label: `${s.nameKey ? t(s.nameKey) : s.name} · ${s.startTime}–${s.endTime}`,
    value: s.id,
  })),
);
const valid = computed(
  () =>
    !!stop.value?.times[shiftId.value] &&
    !!shift.value &&
    /^\d{4}-\d{2}-\d{2}$/.test(date.value) &&
    Number.isFinite(new Date(`${date.value}T12:00:00`).getTime()) &&
    Number.isFinite(walk.value) &&
    walk.value >= 0 &&
    walk.value <= 240 &&
    Number.isFinite(buffer.value) &&
    buffer.value >= 0 &&
    buffer.value <= 120,
);
const times = computed(() =>
  valid.value && shift.value
    ? journeyTimes(
        new Date(`${date.value}T12:00:00`),
        shift.value.startTime,
        stop.value!.times[shiftId.value]!,
        walk.value,
        buffer.value,
      )
    : null,
);
const walkingUrl = computed(
  () =>
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(stopSearch(stop.value?.name ?? '', route.value?.name ?? ''))}&travelmode=walking${origin.value.trim() ? `&origin=${encodeURIComponent(origin.value.trim())}` : ''}`,
);
const allStops = computed(() =>
  dhlBusRoutes
    .flatMap((r) => r.stops.map((s) => ({ route: r, stop: s })))
    .filter((i) =>
      `${i.stop.name} ${i.route.code} ${i.route.name}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase()
        .includes(
          (search.value ?? '')
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLocaleLowerCase(),
        ),
    ),
);
function format(value: Date) {
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(value);
}
function pick(r: string, s: string) {
  guidedSelected.value = true;
  routeId.value = r;
  stopId.value = s;
  step.value = 2;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function save() {
  if (!valid.value) return;
  Object.assign(app.activeProfile.transport, {
    mode: 'bus',
    busRouteId: routeId.value,
    busStopId: stopId.value,
    leaveBeforeReferenceMinutes: walk.value + buffer.value,
  });
  $q.notify({ type: 'positive', message: t('journey.saved') });
}
</script>
<style scoped>
.journey-choices {
  display: grid;
  gap: 12px;
}
.journey-choices .q-btn {
  min-height: 64px;
}
.journey-page {
  max-width: 800px;
  margin: auto;
}
h1 {
  font-size: 1.8rem;
  line-height: 1.3;
}
h2 {
  font-size: 1.2rem;
  line-height: 1.4;
}
.journey-stops {
  max-height: 420px;
  overflow: auto;
}
</style>
