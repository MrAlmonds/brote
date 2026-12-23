extends SceneTree
# Banco de pruebas: dibuja la planta con los mensajes que manda la web, sin navegador ni exportar, y guarda capturas.
# Uso (con pantalla virtual):
#   xvfb-run -a $GODOT --path godot --rendering-driver opengl3 --resolution 411x891 --script res://banco/banco.gd -- mensajes.json plan.json carpeta
# `mensajes.json`: lo que GodotView pone en la cola (con una «scene»). `plan.json`: lista de tomas:
#   {"name":"a","msgs":[…],"at":[x,z],"yaw":0,"pitch":0,"frames":10}
func _initialize():
	run()

func read(path):
	return JSON.parse_string(FileAccess.get_file_as_string(path))

func run():
	var args=OS.get_cmdline_user_args()
	var hospital=load("res://hospital.gd").new()
	hospital.bench=true
	root.add_child(hospital)
	await process_frame
	for msg in read(args[0]):hospital.hosted(msg)
	for k in 4:await process_frame
	for shot in read(args[1]):
		var t0=Time.get_ticks_usec()
		for msg in shot.get("msgs",[]):hospital.hosted(msg)
		if shot.has("at"):
			hospital.wpos=Vector3(shot.at[0],0,shot.at[1])
			hospital.wpath.clear()
			hospital.wlook=null
		# `look`: [x, z, zoom, pitch] de la cámara de planta.
		if shot.has("look"):
			hospital.glide={}
			hospital.target=Vector3(shot.look[0],.6,shot.look[1])
			hospital.zoom=shot.look[2]
			hospital.pitch=shot.look[3]
			hospital.update_camera()
		if shot.has("yaw"):hospital.wyaw=shot.yaw
		if shot.has("pitch"):hospital.wpitch=shot.pitch
		if hospital.walking:hospital.walk_cam()
		for k in int(shot.get("frames",3)):await process_frame
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(args[2].path_join(shot.name+".png"))
		print("toma ",shot.name," ",(Time.get_ticks_usec()-t0)/1000," ms  draw=",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)," tris=",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
	quit()
