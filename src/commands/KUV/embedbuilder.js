
async function handlePostEmbed(selectInteraction, rootInteraction, state, guild) {
    if (
        !state.title &&
        !state.description &&
        state.fields.length === 0 &&
        !state.author?.name
    ) {
        await selectInteraction.deferUpdate();
        await replyUserError(selectInteraction, {
            type: ErrorTypes.VALIDATION,
            message: 'Add at least a title, description, or field before posting.',
        });
        return;
    }

    await selectInteraction.deferUpdate();

    const chanSelect = new ChannelSelectMenuBuilder()
        .setCustomId('eb_post_channel')
        .setPlaceholder('Select a channel...')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

    await selectInteraction.followUp({
        embeds: [
            new EmbedBuilder()
                .setTitle('Post Announcement')
                .setDescription('Select the channel where your announcement will be posted.')
                .setColor(getColor('info')),
        ],
        components: [new ActionRowBuilder().addComponents(chanSelect)],
        flags: MessageFlags.Ephemeral,
    });

    const chanCollector = rootInteraction.channel.createMessageComponentCollector({
        componentType: ComponentType.ChannelSelect,
        filter: i =>
            i.user.id === selectInteraction.user.id &&
            i.customId === 'eb_post_channel',
        time: 60_000,
        max: 1,
    });

    chanCollector.on('collect', async chanInter => {
        try {
            await chanInter.deferUpdate();

            const channel = chanInter.channels.first();

            if (!channel) {
                await replyUserError(chanInter, {
                    type: ErrorTypes.USER_INPUT,
                    message: 'Could not resolve the selected channel.',
                });
                return;
            }

            const botMember = guild.members.me;
            const perms = channel.permissionsFor(botMember);

            if (!perms?.has(PermissionFlagsBits.ManageWebhooks)) {
                await replyUserError(chanInter, {
                    type: ErrorTypes.PERMISSION,
                    message: 'I need Manage Webhooks permission in that channel.',
                });
                return;
            }

            const finalEmbed = buildPreviewEmbed(state);

            if (
                finalEmbed.data.description ===
                '*(Empty — use the menu below to add content)*'
            ) {
                finalEmbed.setDescription(null);
            }

            // Find an existing webhook owned by this bot.
            const webhooks = await channel.fetchWebhooks();

            let webhook = webhooks.find(
                hook => hook.owner?.id === botMember.id
            );

            // Create a webhook if the bot does not already own one.
            if (!webhook) {
                webhook = await channel.createWebhook({
                    name: 'RSS Announcements',
                    reason: `Announcement created by ${selectInteraction.user.tag}`,
                });
            }

            // Send the announcement through the webhook.
            await webhook.send({
                embeds: [finalEmbed],
                allowedMentions: {
                    parse: ['roles', 'users'],
                },
            });

            await chanInter.followUp({
                embeds: [
                    successEmbed(
                        'Announcement Sent',
                        `Your announcement was posted to ${channel} using a webhook.`
                    ),
                ],
                flags: MessageFlags.Ephemeral,
            });

        } catch (error) {
            logger.error('Webhook announcement failed:', error);

            await replyUserError(chanInter, {
                type: ErrorTypes.UNKNOWN,
                message: 'Something went wrong while posting your announcement.',
            }).catch(() => {});
        }
    });
}
