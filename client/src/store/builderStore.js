import { createContext, createElement, useContext, useMemo, useReducer } from "react";

const initialState = {
  currentStep: 0,
  basics: {
    storeName: "",
    projectName: "",
    description: "",
    industry: "",
  },
  modules: [],
  options: {
    visualStyle: "Minimal",
    language: "JavaScript",
    includeSampleData: false,
  },
};

function builderReducer(state, action) {
  switch (action.type) {
    case "set-step":
      return { ...state, currentStep: action.step };
    case "update-basics":
      return {
        ...state,
        basics: { ...state.basics, [action.field]: action.value },
      };
    case "add-module":
      if (!action.name || state.modules.includes(action.name)) return state;
      return { ...state, modules: [...state.modules, action.name] };
    case "remove-module":
      return {
        ...state,
        modules: state.modules.filter((module) => module !== action.name),
      };
    case "update-option":
      return {
        ...state,
        options: { ...state.options, [action.field]: action.value },
      };
    case "reset":
      return initialState;
    default:
      return state;
  }
}

const BuilderContext = createContext(null);

export function BuilderProvider({ children }) {
  const [state, dispatch] = useReducer(builderReducer, initialState);
  const value = useMemo(() => ({ state, dispatch }), [state]);

  return createElement(BuilderContext.Provider, { value }, children);
}

export function useBuilder() {
  const context = useContext(BuilderContext);
  if (!context) {
    throw new Error("useBuilder must be used within a BuilderProvider.");
  }
  return context;
}
