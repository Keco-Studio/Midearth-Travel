export type TourTypeSaveRunner = {
  run: (save: () => Promise<void>) => Promise<boolean>;
};

export type TourListSaveRunner = {
  runTypeSave: (save: () => Promise<void>) => Promise<boolean>;
  runOrderSave: (save: () => Promise<void>) => Promise<boolean>;
};

export function createTourTypeSaveRunner(): TourTypeSaveRunner {
  let saving = false;

  return {
    async run(save) {
      if (saving) return false;
      saving = true;
      try {
        await save();
        return true;
      } finally {
        saving = false;
      }
    },
  };
}

export function createTourListSaveRunner(): TourListSaveRunner {
  const runner = createTourTypeSaveRunner();

  return {
    runTypeSave: runner.run,
    runOrderSave: runner.run,
  };
}
