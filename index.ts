
import fs from 'fs';
import { run, errorMessage } from "./runtime/run.ts";

fs.readFile(`./test.txt`, "utf8", (err, data) => {
    if (err) {
      console.error("No such file with .CODE extension found.");
      return;
    }

    try {
      run(data);
    } catch (e) {
      console.error(errorMessage(e));
      process.exit(1);
    }
    console.log("\nNO ERROR!")
});
