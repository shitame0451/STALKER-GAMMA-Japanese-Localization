#include "common.h"

// True Stalker-inspired adaptive drop shadow (1080p baseline, scaled across 1K / 2K / 4K):
//   - Body text (1080p cell <= 26px): (+1.0, +1.0) px crisp diagonal drop shadow
//   - Headers   (1080p cell >= 58px): smoothly deepens vertical grounding to (+1.0, +1.75) px
//   - Expands quad right/bottom by (offPx + softPx) so penumbra never clips at glyph bounds.
#define JP_SHADOW_OFF_X_1080      1.0f
#define JP_SHADOW_OFF_Y_BODY_1080 1.0f
#define JP_SHADOW_OFF_Y_HDR_1080  1.75f
#define JP_SHADOW_SOFT_1080       0.20f

struct v2g_FontShadow
{
	float4 HPos  : SV_Position;
	float2 Tex0  : TEXCOORD0;
	float4 Color : COLOR0;
};

struct g2p_FontShadow
{
	float4 HPos                    : SV_Position;
	float2 Tex0                    : TEXCOORD0;
	float4 Color                   : COLOR0;
	nointerpolation float4 UvBound : TEXCOORD1;
	nointerpolation float2 UvStep  : TEXCOORD2;
	nointerpolation float2 UvSoft  : TEXCOORD3;
};

[maxvertexcount(4)]
void main(
	triangle v2g_FontShadow input[3],
	uint primID : SV_PrimitiveID,
	inout TriangleStream<g2p_FontShadow> triStream)
{
	// QuadIB emits 2 triangles per glyph:
	//   even primID: (v0=BL, v1=TL, v2=BR)
	//   odd  primID: (v3=TR, v2=BR, v1=TL) -> skip
	if ((primID & 1u) != 0u)
		return;

	v2g_FontShadow v0 = input[0]; // Bottom-Left
	v2g_FontShadow v1 = input[1]; // Top-Left
	v2g_FontShadow v2 = input[2]; // Bottom-Right

	float scale = max(1.0f, screen_res.y / 1080.0f);

	float quadW = max(abs(v2.HPos.x - v0.HPos.x) * 0.5f * screen_res.x, 1e-4f);
	float quadH = max(abs(v1.HPos.y - v0.HPos.y) * 0.5f * screen_res.y, 1e-4f);

	// Resolution-independent glyph height (equivalent cell height at 1080p)
	float baseH = quadH / scale;
	float hdrT  = saturate((baseH - 26.0f) / 32.0f);

	float2 offPx = float2(
		JP_SHADOW_OFF_X_1080,
		lerp(JP_SHADOW_OFF_Y_BODY_1080, JP_SHADOW_OFF_Y_HDR_1080, hdrT)
	) * scale;

	// Subtle penumbra radius: keeps 1080p kanji crisp while softening 2K/4K/header edges
	float softPx = JP_SHADOW_SOFT_1080 * scale * lerp(0.35f, 1.0f, hdrT);

	// Shadow center is at +offPx and offPx - softPx > 0, so only Right/Bottom extend past the glyph quad
	float2 exPx = offPx + float2(softPx, softPx);
	float exX = exPx.x * 2.0f * screen_res.z;
	float exY = exPx.y * 2.0f * screen_res.w;

	float2 uvPerPx = float2(
		(v2.Tex0.x - v0.Tex0.x) / quadW,
		(v0.Tex0.y - v1.Tex0.y) / quadH
	);

	float4 uvBound = float4(
		min(v0.Tex0.x, v2.Tex0.x),
		min(v1.Tex0.y, v0.Tex0.y),
		max(v0.Tex0.x, v2.Tex0.x),
		max(v1.Tex0.y, v0.Tex0.y)
	);
	float2 uvStep = uvPerPx * offPx;
	float2 uvEx   = uvPerPx * exPx;
	float2 uvSoft = uvPerPx * softPx;

	g2p_FontShadow o;
	o.UvBound = uvBound;
	o.UvStep  = uvStep;
	o.UvSoft  = uvSoft;

	// 0: Bottom-Left (expanded down)
	o.HPos  = float4(v0.HPos.x, v0.HPos.y - exY, v0.HPos.z, v0.HPos.w);
	o.Tex0  = float2(v0.Tex0.x, v0.Tex0.y + uvEx.y);
	o.Color = v0.Color;
	triStream.Append(o);

	// 1: Top-Left (unchanged)
	o.HPos  = v1.HPos;
	o.Tex0  = v1.Tex0;
	o.Color = v1.Color;
	triStream.Append(o);

	// 2: Bottom-Right (expanded right & down)
	o.HPos  = float4(v2.HPos.x + exX, v2.HPos.y - exY, v2.HPos.z, v2.HPos.w);
	o.Tex0  = float2(v2.Tex0.x + uvEx.x, v2.Tex0.y + uvEx.y);
	o.Color = v2.Color;
	triStream.Append(o);

	// 3: Top-Right (expanded right)
	o.HPos  = float4(v2.HPos.x + exX, v1.HPos.y, v1.HPos.z, v1.HPos.w);
	o.Tex0  = float2(v2.Tex0.x + uvEx.x, v1.Tex0.y);
	o.Color = v1.Color;
	triStream.Append(o);

	triStream.RestartStrip();
}
