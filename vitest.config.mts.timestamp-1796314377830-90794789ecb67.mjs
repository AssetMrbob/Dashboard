import "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
const __vite_injected_original_import_meta_url = "file:///sessions/rcw-01pvas4tibtbz4wnftbtfxr7/mnt/Dashboard/vitest.config.mts";
var vitest_config_default = defineConfig({
	resolve: { alias: {
		"@": fileURLToPath(new URL("./src", __vite_injected_original_import_meta_url)),
		"server-only": fileURLToPath(new URL("./tests/server-only-stub.ts", __vite_injected_original_import_meta_url))
	} },
	test: {
		environment: "node",
		include: ["tests/**/*.test.ts"]
	}
});
export { vitest_config_default as default };

//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidml0ZXN0LmNvbmZpZy5qcyIsIm5hbWVzIjpbXSwic291cmNlcyI6WyIvc2Vzc2lvbnMvcmN3LTAxcHZhczR0aWJ0Yno0d25mdGJ0ZnhyNy9tbnQvRGFzaGJvYXJkL3ZpdGVzdC5jb25maWcubXRzIl0sInNvdXJjZXNDb250ZW50IjpbImltcG9ydCB7IGZpbGVVUkxUb1BhdGggfSBmcm9tIFwibm9kZTp1cmxcIjtcbmltcG9ydCB7IGRlZmluZUNvbmZpZyB9IGZyb20gXCJ2aXRlc3QvY29uZmlnXCI7XG5cbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XG4gIHJlc29sdmU6IHsgYWxpYXM6IHtcbiAgICBcIkBcIjogZmlsZVVSTFRvUGF0aChuZXcgVVJMKFwiLi9zcmNcIiwgaW1wb3J0Lm1ldGEudXJsKSksXG4gICAgXCJzZXJ2ZXItb25seVwiOiBmaWxlVVJMVG9QYXRoKG5ldyBVUkwoXCIuL3Rlc3RzL3NlcnZlci1vbmx5LXN0dWIudHNcIiwgaW1wb3J0Lm1ldGEudXJsKSksXG4gIH0gfSxcbiAgdGVzdDogeyBlbnZpcm9ubWVudDogXCJub2RlXCIsIGluY2x1ZGU6IFtcInRlc3RzLyoqLyoudGVzdC50c1wiXSB9LFxufSk7XG4iXSwibWFwcGluZ3MiOiI7OztBQUFtTixNQUFNLDJDQUEyQztBQUdwUSxJQUFBLHdCQUFlLGFBQWE7Q0FDMUIsU0FBUyxFQUFFLE9BQU87RUFDaEIsS0FBSyxjQUFjLElBQUksSUFBSSxTQUFBLHdDQUF3QixDQUFDO0VBQ3BELGVBQWUsY0FBYyxJQUFJLElBQUksK0JBQUEsd0NBQThDLENBQUM7Q0FDdEYsRUFBRTtDQUNGLE1BQU07RUFBRSxhQUFhO0VBQVEsU0FBUyxDQUFDLG9CQUFvQjtDQUFFO0FBQy9ELENBQUMifQ==