module.exports = {
    apps: [
      {
        name: "inactive-cron",
        script: "dist/workers/inactiveCron.js"
      },
      {
        name: "email-worker",
        script: "dist/workers/emailWorker.js",
        instances: "max",
        exec_mode: "cluster"
      }
    ]
  };
  