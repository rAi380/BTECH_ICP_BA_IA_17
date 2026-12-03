import { create } from 'zustand';
import { api } from '../api/client';

const DEFAULT_BLUEPRINT = {
  buildId: null,
  name: 'Bloom Boutique',
  store: {
    currency: 'INR',
    theme: { primary: '#6366F1', accent: '#14B8A6' },
    logoUrl: '',
  },
  modules: ['products'],
  options: {
    products: { variants: true, categories: true },
    payments: { provider: 'mock' },
    auth: { strategy: 'jwt' },
  },
};

export const useBuilderStore = create((set, get) => ({
  catalogue: [],
  catalogueLoading: false,
  blueprint: structuredClone(DEFAULT_BLUEPRINT),
  preview: { resolved: ['products'], autoAdded: [], envKeys: [], fileTree: [] },
  previewLoading: false,
  previewError: '',

  fetchCatalogue: async () => {
    set({ catalogueLoading: true });
    try {
      const res = await api.get('/modules');
      set({ catalogue: res.data.data || [], catalogueLoading: false });
    } catch {
      set({ catalogueLoading: false });
    }
  },

  refreshPreview: async () => {
    const { blueprint } = get();
    if (!blueprint.modules.length) {
      set({ preview: { resolved: [], autoAdded: [], envKeys: [], fileTree: [] }, previewError: '' });
      return;
    }
    set({ previewLoading: true, previewError: '' });
    try {
      const res = await api.post('/resolve', {
        name: blueprint.name || 'Preview Store',
        store: blueprint.store,
        modules: blueprint.modules,
        options: blueprint.options,
      });
      set({ preview: res.data.data, previewLoading: false });
    } catch (err) {
      set({
        previewError: err.response?.data?.error?.message || 'Could not resolve modules',
        previewLoading: false,
      });
    }
  },

  setBasics: (patch) => {
    set((state) => ({
      blueprint: {
        ...state.blueprint,
        name: patch.name ?? state.blueprint.name,
        store: {
          ...state.blueprint.store,
          ...(patch.store || {}),
          theme: {
            ...state.blueprint.store.theme,
            ...(patch.store?.theme || {}),
          },
        },
      },
    }));
  },

  setModules: (modules) => {
    set((state) => ({
      blueprint: { ...state.blueprint, modules },
    }));
    get().refreshPreview();
  },

  setModuleOption: (moduleKey, optKey, value) => {
    set((state) => ({
      blueprint: {
        ...state.blueprint,
        options: {
          ...state.blueprint.options,
          [moduleKey]: {
            ...(state.blueprint.options[moduleKey] || {}),
            [optKey]: value,
          },
        },
      },
    }));
    get().refreshPreview();
  },

  loadBuild: (buildDoc) => {
    set({
      blueprint: {
        buildId: buildDoc._id,
        name: buildDoc.name,
        store: {
          currency: buildDoc.store?.currency || 'INR',
          theme: buildDoc.store?.theme || { primary: '#6366F1', accent: '#14B8A6' },
          logoUrl: buildDoc.store?.logoUrl || '',
        },
        modules: buildDoc.modules || ['products'],
        options: buildDoc.options || {},
      },
    });
    get().refreshPreview();
  },

  resetBlueprint: () => {
    set({ blueprint: structuredClone(DEFAULT_BLUEPRINT) });
    get().refreshPreview();
  },
}));
