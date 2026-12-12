function normal(shader, t_base, t_second, t_detail)
	shader:begin("font_jp_shadow", "font_jp_shadow", "font_jp_shadow")
		: fog   (false)
		: zb    (false, false)
		: blend (true, blend.srcalpha, blend.invsrcalpha)
	shader:dx10texture("s_base", t_base)
	shader:dx10sampler("smp_base")
end
