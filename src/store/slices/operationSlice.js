import { createBooleanSubtractionActions } from "./operations/booleanSubtractionSlice";
import { createEdgeJointActions } from "./operations/edgeJointSlice";
import { createPlaneCutActions } from "./operations/planeCutSlice";
import { createRipCutActions } from "./operations/ripCutSlice";

export const createOperationSlice = (set, get) => ({
  ...createBooleanSubtractionActions(set, get),
  ...createEdgeJointActions(set, get),
  ...createPlaneCutActions(set, get),
  ...createRipCutActions(set, get),
});
