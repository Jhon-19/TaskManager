import { theme as antdTheme } from "antd";

export const customTheme = {
  algorithm: antdTheme.defaultAlgorithm,

  token: {
    colorPrimary: "#2563EB",

    colorSuccess: "#10B981",
    colorWarning: "#F59E0B",
    colorError: "#EF4444",

    colorBgBase: "#FFFFFF",
    colorBgContainer: "#FFFFFF",
    colorBgElevated: "#FFFFFF",

    colorText: "#0F172A",
    colorTextSecondary: "#475569",
    colorTextTertiary: "#94A3B8",

    colorBorder: "rgba(15, 23, 42, 0.1)",
    colorBorderSecondary: "rgba(15, 23, 42, 0.06)",

    borderRadius: 8,
    borderRadiusSM: 6,
    borderRadiusLG: 12,

    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang SC", "Hiragino Sans GB", sans-serif',

    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
    boxShadowSecondary: "0 12px 32px rgba(15, 23, 42, 0.12)",
  },

  components: {
    Button: {
      colorPrimaryHover: "#1D4ED8",
      colorPrimaryActive: "#1E40AF",
      controlHeight: 32,
      borderRadius: 8,
      defaultShadow: "none",
      primaryShadow: "0 1px 2px rgba(37, 99, 235, 0.24)",
    },

    Input: {
      activeBorderColor: "#2563EB",
      hoverBorderColor: "rgba(37, 99, 235, 0.45)",
      activeShadow: "0 0 0 3px rgba(37, 99, 235, 0.14)",
      borderRadius: 7,
    },

    InputNumber: {
      activeBorderColor: "#2563EB",
      hoverBorderColor: "rgba(37, 99, 235, 0.45)",
      activeShadow: "0 0 0 3px rgba(37, 99, 235, 0.14)",
      borderRadius: 7,
    },

    DatePicker: {
      activeBorderColor: "#2563EB",
      hoverBorderColor: "rgba(37, 99, 235, 0.45)",
      activeShadow: "0 0 0 3px rgba(37, 99, 235, 0.14)",
      borderRadius: 7,
    },

    Checkbox: {
      borderRadiusSM: 5,
      colorPrimary: "#2563EB",
      colorPrimaryHover: "#1D4ED8",
    },

    Switch: {
      colorPrimary: "#2563EB",
      colorPrimaryHover: "#1D4ED8",
    },

    Segmented: {
      trackBg: "rgba(15, 23, 42, 0.06)",
      itemSelectedBg: "#FFFFFF",
      itemSelectedColor: "#0F172A",
      itemColor: "#475569",
      borderRadius: 8,
      borderRadiusSM: 6,
    },

    Drawer: {
      colorBgElevated: "#FFFFFF",
    },

    Modal: {
      borderRadiusLG: 12,
    },

    Layout: {
      bodyBg: "#FFFFFF",
      siderBg: "#F4F5F7",
      headerBg: "#FFFFFF",
    },
  },
};
