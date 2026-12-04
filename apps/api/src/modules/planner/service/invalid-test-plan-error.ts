export class InvalidTestPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidTestPlanError";
  }
}

export class UnsafeTestPlanError extends InvalidTestPlanError {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeTestPlanError";
  }
}
