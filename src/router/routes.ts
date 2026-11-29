import type { RouteRecordRaw } from 'vue-router';
import { appReadiness } from 'src/services/app-readiness';

const routes: RouteRecordRaw[] = [
  {
    path: '/onboarding',
    component: () => import('pages/OnboardingPage.vue'),
  },
  {
    path: '/owner-analytics',
    meta: { public: true },
    component: () => import('pages/AdminAnalyticsPage.vue'),
  },
  {
    path: '/api-docs',
    meta: { public: true },
    component: () => import('pages/ApiDocsPage.vue'),
  },
  {
    path: '/connect',
    meta: { public: true },
    component: () => import('pages/IntegrationConnectPage.vue'),
  },
  {
    path: '/account',
    component: () => import('pages/IntegrationAccountPage.vue'),
  },
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => appReadiness.loadRoute('/') },
      { path: 'tomorrow', component: () => appReadiness.loadRoute('/tomorrow') },
      { path: 'calendar', component: () => appReadiness.loadRoute('/calendar') },
      { path: 'statistics', component: () => appReadiness.loadRoute('/statistics') },
      { path: 'patterns', redirect: { path: '/settings', query: { tab: 'patterns' } } },
      { path: 'reminders', redirect: { path: '/settings', query: { tab: 'reminders' } } },
      { path: 'alarms', redirect: { path: '/settings', query: { tab: 'reminders' } } },
      { path: 'whats-new', component: () => appReadiness.loadRoute('/whats-new') },
      { path: 'support', component: () => appReadiness.loadRoute('/support') },
      { path: 'settings', component: () => appReadiness.loadRoute('/settings') },
      { path: 'journey', component: () => appReadiness.loadRoute('/journey') },
      { path: 'privacy', component: () => appReadiness.loadRoute('/privacy') },
    ],
  },

  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/ErrorNotFound.vue'),
  },
];

export default routes;
