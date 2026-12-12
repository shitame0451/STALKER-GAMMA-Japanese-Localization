#include "common.h"

struct v2g_FontShadow
{
	float4 HPos  : SV_Position;
	float2 Tex0  : TEXCOORD0;
	float4 Color : COLOR0;
};

v2g_FontShadow main(v_TL_positiont I)
{
	v2g_FontShadow O;

	I.P.xy  += 0.5f;
	O.HPos.x = I.P.x * screen_res.z * 2.0f - 1.0f;
	O.HPos.y = (I.P.y * screen_res.w * 2.0f - 1.0f) * -1.0f;
	O.HPos.zw = I.P.zw;

	O.Tex0  = I.Tex0;
	O.Color = I.Color.bgra;

	return O;
}
