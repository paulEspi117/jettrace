import { createTheme } from '@mui/material/styles';

export type ThemeMode = 'light' | 'dark';

/**
 * JetTrace Material Design 3 Tonal Theme
 * Aesthetic: Aviation Cartography & Climate Editorial
 * - Light: Atmospheric slate-mist ground (#EEF2F6), crisp white tonal cards,
 *   deep aerospace navy primary (#0F3D6E), burnt vermilion carbon accent (#C2410C),
 *   and pine green climate benchmark (#166534).
 * - Dark: Night flight-deck obsidian (#0B111B), layered slate surfaces (#131C2B),
 *   cockpit sky primary (#7CC4FA), warm amber carbon accent (#FB923C), emerald (#4ADE80).
 */
export function createJetTraceTheme(mode: ThemeMode) {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? '#7CC4FA' : '#0F3D6E',
        light: isDark ? '#BAE0FD' : '#255D99',
        dark: isDark ? '#389AEF' : '#092748',
        contrastText: isDark ? '#08121E' : '#FFFFFF',
      },
      secondary: {
        main: isDark ? '#A78BFA' : '#4338CA',
      },
      warning: {
        main: isDark ? '#FB923C' : '#C2410C',
      },
      error: {
        main: isDark ? '#F87171' : '#B91C1C',
      },
      success: {
        main: isDark ? '#4ADE80' : '#166534',
      },
      divider: isDark ? 'rgba(148, 163, 184, 0.16)' : '#D8E1EC',
      text: {
        primary: isDark ? '#F1F5F9' : '#0F172A',
        secondary: isDark ? '#94A3B8' : '#475569',
      },
      background: {
        default: isDark ? '#0B111B' : '#EEF2F6',
        paper: isDark ? '#131C2B' : '#FFFFFF',
      },
    },
    typography: {
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      h4: {
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        fontWeight: 800,
        fontSize: 'var(--text-2xl)',
        letterSpacing: '-0.025em',
        lineHeight: 1.15,
      },
      h5: {
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        fontWeight: 700,
        fontSize: 'var(--text-xl)',
        letterSpacing: '-0.02em',
        lineHeight: 1.2,
      },
      h6: {
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        fontWeight: 700,
        fontSize: 'var(--text-lg)',
        letterSpacing: '-0.015em',
        lineHeight: 1.25,
      },
      subtitle1: {
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        fontWeight: 700,
        letterSpacing: '-0.01em',
      },
      subtitle2: {
        fontWeight: 600,
        lineHeight: 1.35,
      },
      body1: {
        lineHeight: 1.55,
      },
      body2: {
        lineHeight: 1.5,
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '-0.005em',
      },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: isDark ? '#0B111B' : '#EEF2F6',
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderColor: isDark ? 'rgba(148, 163, 184, 0.16)' : '#D8E1EC',
          },
          elevation1: {
            border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.15)' : '#D8E1EC'}`,
            boxShadow: isDark
              ? '0 2px 10px rgba(0, 0, 0, 0.28)'
              : '0 1px 3px rgba(15, 23, 42, 0.05), 0 4px 12px rgba(15, 23, 42, 0.03)',
          },
          elevation2: {
            border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.18)' : '#CBD6E4'}`,
            boxShadow: isDark
              ? '0 8px 28px rgba(0, 0, 0, 0.42)'
              : '0 4px 20px rgba(15, 23, 42, 0.07)',
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            borderRadius: 14,
            border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.15)' : '#D8E1EC'}`,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 9,
            minHeight: 36,
            paddingInline: 14,
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
            },
          },
          contained: {
            '&:hover': {
              filter: 'brightness(0.94)',
            },
          },
        },
      },
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: {
            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F1F5F9',
            borderRadius: 10,
            padding: 3,
            gap: 2,
            border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.16)' : '#D8E1EC'}`,
          },
          grouped: {
            border: 'none',
            borderRadius: '7px !important',
            margin: 0,
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.8125rem',
            padding: '5px 12px',
            color: isDark ? '#94A3B8' : '#475569',
            '&.Mui-selected': {
              backgroundColor: isDark ? '#7CC4FA' : '#0F3D6E',
              color: isDark ? '#08121E' : '#FFFFFF',
              '&:hover': {
                backgroundColor: isDark ? '#BAE0FD' : '#092748',
              },
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 8,
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            '& .MuiTableCell-head': {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC',
              color: isDark ? '#CBD5E1' : '#334155',
              fontWeight: 600,
              fontSize: '0.78rem',
              borderBottom: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.18)' : '#D8E1EC'}`,
              paddingTop: 11,
              paddingBottom: 11,
            },
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:last-child td': {
              borderBottom: 0,
            },
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 16,
          },
          paperFullScreen: {
            borderRadius: 0,
            paddingBottom: 'env(safe-area-inset-bottom)',
          },
        },
      },
    },
  });
}
