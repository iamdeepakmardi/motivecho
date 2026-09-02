import { describe, it, expect } from "vitest";
import React from "react";
import ReactDOMServer from "react-dom/server";
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
} from "./dropdown-menu";

describe("DropdownMenu Components Resilience", () => {
  it("renders DropdownMenuLabel safely outside DropdownMenuGroup without throwing MenuGroupContext error", () => {
    expect(() => {
      const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(DropdownMenuLabel, { className: "test-label" }, "User Profile")
      );
      expect(html).toContain("User Profile");
      expect(html).toContain("test-label");
      expect(html).toContain('data-slot="dropdown-menu-label"');
    }).not.toThrow();
  });

  it("renders DropdownMenuLabel inside DropdownMenuGroup with Base UI group structure", () => {
    expect(() => {
      const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(
          DropdownMenuGroup,
          null,
          React.createElement(DropdownMenuLabel, null, "Grouped Title")
        )
      );
      expect(html).toContain("Grouped Title");
      expect(html).toContain('data-slot="dropdown-menu-group"');
    }).not.toThrow();
  });
});
